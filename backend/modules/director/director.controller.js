import db from '../../config/db.js';

// ======================================================
// HÀM DÙNG CHUNG: LƯU DB & GỬI THÔNG BÁO ĐẾN NHÂN VIÊN TRONG PHÒNG BAN
// ======================================================
const notifyDepartment = async (req, departmentId, notification) => {
  if (!departmentId) return;

  const [employees] = await db.query(
    `SELECT id
     FROM users
     WHERE department_id = ?
       AND status = 1
       AND LOWER(role) IN ('nhanvien', 'nhan_vien', 'employee')`,
    [departmentId]
  );

  try {
    for (const employee of employees) {
      await db.query(
        `INSERT INTO notifications (user_id, task_id, type, title, message)
         VALUES (?, ?, ?, ?, ?)`,
        [
          employee.id,
          notification.taskId || null,
          notification.type || 'TASK_INFO',
          notification.title || 'Thông báo công việc',
          notification.message || '',
        ]
      );
    }
  } catch (notifErr) {
    console.warn('Lưu ý bảng notifications:', notifErr.message);
  }

  const io = req.app.get('io');
  if (!io) return;

  employees.forEach((employee) => {
    io.to(`user_${employee.id}`).emit('notification', {
      ...notification,
      createdAt: new Date(),
    });
  });
};

// Hàm ghi lịch sử trạng thái công việc (Bảng task_status_history)
const logTaskStatusHistory = async (taskId, oldStatus, newStatus, changedBy) => {
  if (!changedBy || oldStatus === newStatus) return;
  try {
    await db.query(
      `INSERT INTO task_status_history (task_id, old_status, new_status, changed_by)
       VALUES (?, ?, ?, ?)`,
      [taskId, oldStatus || null, newStatus, changedBy]
    );
  } catch (err) {
    console.warn('Lưu ý bảng task_status_history:', err.message);
  }
};

// 0. LẤY DANH SÁCH NHÂN VIÊN
export const getEmployees = async (req, res) => {
  try {
    const [employees] = await db.query(
      `SELECT id, full_name, department_id
       FROM users
       WHERE LOWER(role) IN ('nhanvien', 'nhan_vien', 'employee')
       ORDER BY full_name ASC`
    );

    return res.status(200).json({ success: true, data: employees });
  } catch (error) {
    console.error('Lỗi getEmployees:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách nhân viên', error: error.message });
  }
};

// 0b. LẤY DANH SÁCH PHÒNG BAN
export const getDepartments = async (req, res) => {
  try {
    const [departments] = await db.query(
      `SELECT id, name, description FROM departments ORDER BY id ASC`
    );
    return res.status(200).json({ success: true, data: departments });
  } catch (error) {
    console.error('Lỗi getDepartments:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi lấy danh sách phòng ban', error: error.message });
  }
};

// 1. LẤY DANH SÁCH TIẾN ĐỘ CÔNG VIỆC
export const getProjects = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        t.id,
        t.task_code AS id_code,
        t.title,
        t.description,
        CASE
          WHEN t.status IN ('COMPLETED', 'HOAN_THANH') THEN 'COMPLETED'
          WHEN t.status IN ('CHO_KIEM_TRA', 'CHO_DUYET') THEN 'CHO_KIEM_TRA'
          WHEN t.due_date < CURDATE() THEN 'QUA_HAN'
          ELSE t.status
        END AS status,
        t.progress,
        t.due_date,
        t.department_id,
        d.name AS department_name
      FROM tasks t
      LEFT JOIN departments d ON t.department_id = d.id
      ORDER BY t.created_at DESC
    `);

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('Lỗi getProjects:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách tiến độ công việc', error: error.message });
  }
};

// 1b. LẤY DANH SÁCH CÔNG VIỆC KÈM PHÒNG BAN VÀ BÀI NỘP
export const getTasks = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        t.id,
        t.task_code,
        t.title,
        t.description,
        t.department_id,
        d.name AS department_name,
        t.progress,
        t.due_date AS deadline,
        t.due_date,
        CASE
          WHEN t.status IN ('COMPLETED', 'HOAN_THANH') THEN 'COMPLETED'
          WHEN t.status IN ('CHO_KIEM_TRA', 'CHO_DUYET') THEN 'CHO_KIEM_TRA'
          WHEN t.due_date < CURDATE() THEN 'QUA_HAN'
          ELSE t.status
        END AS status,
        s.submission_content,
        s.proof_link,
        s.proof_label,
        s.submitted_by,
        u.full_name AS submitter_name,
        DATE_FORMAT(s.submitted_at, '%d/%m/%Y %H:%i') AS submitted_at
      FROM tasks t
      LEFT JOIN departments d ON t.department_id = d.id
      LEFT JOIN (
        SELECT ts1.*
        FROM task_submissions ts1
        INNER JOIN (
          SELECT task_id, MAX(id) AS max_id
          FROM task_submissions
          GROUP BY task_id
        ) ts2 ON ts1.id = ts2.max_id
      ) s ON t.id = s.task_id
      LEFT JOIN users u ON s.submitted_by = u.id
      ORDER BY t.created_at DESC
    `);

    return res.status(200).json(rows);
  } catch (error) {
    console.error('Lỗi getTasks:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách công việc', error: error.message });
  }
};

// 2. KHỞI TẠO CÔNG VIỆC / DỰ ÁN MỚI
export const createProject = async (req, res) => {
  return createTask(req, res);
};

// 3. TẠO VÀ PHÂN CÔNG CÔNG VIỆC CHO PHÒNG BAN (Mục 2.2.4 & Bảng 2.5: Trạng thái ban đầu PENDING)
export const createTask = async (req, res) => {
  try {
    const { title, description, department_id, due_date } = req.body;
    const created_by = req.user?.id;
    const departmentId = Number(department_id);

    if (!title || !department_id || !due_date) {
      return res.status(400).json({
        success: false,
        message: 'Tiêu đề, phòng ban phụ trách và hạn chót là bắt buộc.',
      });
    }

    if (!created_by) {
      return res.status(401).json({ success: false, message: 'Không xác định được tài khoản đăng nhập.' });
    }

    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã phòng ban không hợp lệ.' });
    }

    const [departments] = await db.query(
      `SELECT id, name FROM departments WHERE id = ? LIMIT 1`,
      [departmentId]
    );

    if (departments.length === 0) {
      return res.status(404).json({ success: false, message: 'Phòng ban không tồn tại.' });
    }

    const task_code = 'TSK-' + Math.floor(100 + Math.random() * 900);

    const [result] = await db.query(
      `INSERT INTO tasks
       (task_code, title, description, department_id, created_by, due_date, status, progress)
       VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 0)`,
      [task_code, title.trim(), description || '', departmentId, created_by, due_date]
    );

    await logTaskStatusHistory(result.insertId, null, 'PENDING', created_by);

    await notifyDepartment(req, departmentId, {
      type: 'NEW_TASK',
      title: 'Công việc mới được giao',
      message: `Giám đốc vừa giao công việc [${task_code}]: ${title.trim()}`,
      taskId: result.insertId,
    });

    return res.status(201).json({
      success: true,
      message: 'Tạo và phân công công việc cho phòng ban thành công',
      taskId: result.insertId,
    });
  } catch (error) {
    console.error('Lỗi createTask:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi phân công công việc', error: error.message });
  }
};

// 3b. CẬP NHẬT / SỬA THÔNG TIN CÔNG VIỆC
export const updateTask = async (req, res) => {
  try {
    const taskId = req.params.id;
    const { title, description, department_id, deadline, due_date } = req.body;
    const taskDueDate = deadline || due_date;
    const departmentId = Number(department_id);

    if (!title || !department_id || !taskDueDate) {
      return res.status(400).json({
        success: false,
        message: 'Tiêu đề, phòng ban và hạn chót là bắt buộc.',
      });
    }

    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã phòng ban không hợp lệ.' });
    }

    const [departments] = await db.query(
      `SELECT id FROM departments WHERE id = ? LIMIT 1`,
      [departmentId]
    );

    if (departments.length === 0) {
      return res.status(404).json({ success: false, message: 'Phòng ban không tồn tại.' });
    }

    const [result] = await db.query(
      `UPDATE tasks
       SET title = ?, description = ?, department_id = ?, due_date = ?
       WHERE id = ?`,
      [title.trim(), description || '', departmentId, taskDueDate, taskId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc cần sửa.' });
    }

    await notifyDepartment(req, departmentId, {
      type: 'TASK_UPDATED',
      title: 'Công việc đã được cập nhật',
      message: `Công việc "${title.trim()}" vừa được cập nhật thông tin.`,
      taskId: Number(taskId),
    });

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin công việc thành công!',
    });
  } catch (error) {
    console.error('Lỗi updateTask:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi sửa công việc', error: error.message });
  }
};

// 3c. XÓA CÔNG VIỆC
export const deleteTask = async (req, res) => {
  try {
    const taskId = req.params.id;

    const [taskRows] = await db.query(`SELECT id FROM tasks WHERE id = ? LIMIT 1`, [taskId]);
    if (taskRows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc cần xóa.' });
    }

    await db.query(`DELETE FROM tasks WHERE id = ?`, [taskId]);

    return res.status(200).json({
      success: true,
      message: 'Xóa công việc thành công!',
    });
  } catch (error) {
    console.error('Lỗi deleteTask:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi xóa công việc', error: error.message });
  }
};

// 4. KIỂM TRA VÀ DUYỆT KẾT QUẢ CÔNG VIỆC (Mục 2.2.6 & 2.3.9)
export const reviewTaskResult = async (req, res) => {
  try {
    const taskId = req.params.id || req.body.task_id;
    const { approved, status, note } = req.body;
    const reviewer_id = req.user?.id;

    if (!taskId) {
      return res.status(400).json({ message: 'Thiếu mã hoặc ID công việc (task_id)' });
    }
    if (!reviewer_id) {
      return res.status(401).json({ message: 'Không xác định được người duyệt.' });
    }

    const [taskRows] = await db.query(
      `SELECT id, task_code, title, department_id, status, progress
       FROM tasks
       WHERE id = ? OR task_code = ?
       LIMIT 1`,
      [taskId, taskId]
    );

    if (taskRows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    const taskInfo = taskRows[0];
    const isApproved = approved === true || status === 'COMPLETED' || status === 'APPROVED';

    const newStatus = isApproved ? 'COMPLETED' : 'IN_PROGRESS';
    const newProgress = isApproved ? 100 : Math.min(taskInfo.progress || 50, 80);
    const reviewStatus = isApproved ? 'APPROVED' : 'REJECTED';

    await db.query(
      `UPDATE tasks SET status = ?, progress = ? WHERE id = ?`,
      [newStatus, newProgress, taskInfo.id]
    );

    await db.query(
      `INSERT INTO task_reviews (task_id, reviewer_id, status, note)
       VALUES (?, ?, ?, ?)`,
      [
        taskInfo.id,
        reviewer_id,
        reviewStatus,
        note || (isApproved ? 'Xác nhận Đạt' : 'Chưa đạt - Yêu cầu sửa'),
      ]
    );

    await logTaskStatusHistory(taskInfo.id, taskInfo.status, newStatus, reviewer_id);

    await notifyDepartment(req, taskInfo.department_id, {
      type: isApproved ? 'TASK_APPROVED' : 'TASK_REJECTED',
      title: isApproved ? 'Công việc đã được duyệt!' : 'Yêu cầu chỉnh sửa công việc',
      message: isApproved
        ? `Công việc [${taskInfo.task_code}] "${taskInfo.title}" đã được Giám đốc nghiệm thu Đạt.`
        : `Công việc [${taskInfo.task_code}] cần chỉnh sửa. Ghi chú: ${note || 'Chưa đạt yêu cầu'}`,
      taskId: taskInfo.id,
    });

    return res.status(200).json({
      success: true,
      message: isApproved
        ? 'Đã duyệt công việc Đạt và Hoàn thành'
        : 'Đã yêu cầu phòng ban chỉnh sửa công việc',
    });
  } catch (error) {
    console.error('Lỗi reviewTaskResult:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi duyệt kết quả', error: error.message });
  }
};

// 5. THỐNG KÊ DASHBOARD VÀ BÁO CÁO
export const getDashboard = async (req, res) => {
  try {
    const [counts] = await db.query(`
      SELECT
        COUNT(*) AS totalTasks,
        SUM(
          CASE
            WHEN status IN ('PENDING', 'IN_PROGRESS')
              AND (due_date >= CURDATE() OR due_date IS NULL)
            THEN 1 ELSE 0
          END
        ) AS inProgress,
        SUM(
          CASE
            WHEN status IN ('CHO_KIEM_TRA', 'CHO_DUYET')
            THEN 1 ELSE 0
          END
        ) AS pendingReview,
        SUM(
          CASE
            WHEN status IN ('COMPLETED', 'HOAN_THANH')
            THEN 1 ELSE 0
          END
        ) AS completed
      FROM tasks
    `);

    const [overdueTasks] = await db.query(`
      SELECT
        t.id,
        t.task_code,
        t.title,
        t.department_id,
        d.name AS department_name,
        DATE_FORMAT(t.due_date, '%d/%m/%Y') AS due_date_str,
        DATEDIFF(CURDATE(), t.due_date) AS overdue_days
      FROM tasks t
      LEFT JOIN departments d ON t.department_id = d.id
      WHERE t.status NOT IN ('COMPLETED', 'HOAN_THANH', 'CHO_KIEM_TRA', 'CHO_DUYET')
        AND t.due_date < CURDATE()
      ORDER BY t.due_date ASC
    `);

    const [pendingReviewTasks] = await db.query(`
      SELECT
        t.id AS rawId,
        t.task_code AS id,
        t.title,
        t.department_id,
        d.name AS department_name,
        u.full_name AS submitter,
        DATE_FORMAT(s.submitted_at, '%d/%m/%Y %h:%i %p') AS submitted_at,
        s.submission_content,
        s.proof_link,
        s.proof_label
      FROM tasks t
      LEFT JOIN departments d ON t.department_id = d.id
      LEFT JOIN (
        SELECT ts1.*
        FROM task_submissions ts1
        INNER JOIN (
          SELECT task_id, MAX(id) AS max_id
          FROM task_submissions
          GROUP BY task_id
        ) ts2 ON ts1.id = ts2.max_id
      ) s ON t.id = s.task_id
      LEFT JOIN users u ON s.submitted_by = u.id
      WHERE t.status IN ('CHO_KIEM_TRA', 'CHO_DUYET')
      ORDER BY t.created_at DESC
    `);

    return res.status(200).json({
      success: true,
      data: {
        totalTasks: Number(counts[0].totalTasks) || 0,
        inProgress: Number(counts[0].inProgress) || 0,
        pendingReview: Number(counts[0].pendingReview) || 0,
        completed: Number(counts[0].completed) || 0,
        overdueTasks,
        pendingReviewTasks,
      },
    });
  } catch (error) {
    console.error('Lỗi getDashboard:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy dữ liệu Dashboard', error: error.message });
  }
};

// 6. LẤY DANH SÁCH BÌNH LUẬN CỦA CÔNG VIỆC
export const getDirectorTaskComments = async (req, res) => {
  try {
    const taskId = req.params.id;
    const [comments] = await db.query(
      `SELECT
         c.id,
         c.task_id,
         c.user_id,
         c.content,
         c.created_at,
         u.full_name AS user_name,
         u.role AS user_role
       FROM task_comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.task_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [taskId]
    );

    return res.status(200).json({ success: true, comments, data: comments });
  } catch (error) {
    console.error('Lỗi getDirectorTaskComments:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi lấy danh sách bình luận.', error: error.message });
  }
};

// 7. GIÁM ĐỐC GỬI BÌNH LUẬN VÀO CÔNG VIỆC
export const addDirectorTaskComment = async (req, res) => {
  try {
    const taskId = req.params.id;
    const userId = req.user?.id;
    const content = req.body.content?.trim();

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Không xác định được người dùng đăng nhập.' });
    }
    if (!content) {
      return res.status(400).json({ success: false, message: 'Nội dung bình luận không được để trống.' });
    }
    if (content.length > 2000) {
      return res.status(400).json({ success: false, message: 'Bình luận không được vượt quá 2000 ký tự.' });
    }

    const [taskRows] = await db.query(
      `SELECT id, department_id FROM tasks WHERE id = ? LIMIT 1`,
      [taskId]
    );
    if (taskRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy công việc.' });
    }

    const [result] = await db.query(
      `INSERT INTO task_comments (task_id, user_id, content) VALUES (?, ?, ?)`,
      [taskId, userId, content]
    );

    const [commentRows] = await db.query(
      `SELECT
         c.id,
         c.task_id,
         c.user_id,
         c.content,
         c.created_at,
         u.full_name AS user_name,
         u.role AS user_role
       FROM task_comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.id = ?
       LIMIT 1`,
      [result.insertId]
    );

    const comment = commentRows[0];

    await notifyDepartment(req, taskRows[0].department_id, {
      type: 'TASK_COMMENT',
      title: 'Có bình luận mới về công việc',
      message: `${comment.user_name || 'Giám đốc'}: ${content}`,
      taskId: Number(taskId),
    });

    return res.status(201).json({
      success: true,
      message: 'Gửi bình luận thành công.',
      comment,
      data: comment,
    });
  } catch (error) {
    console.error('Lỗi addDirectorTaskComment:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi gửi bình luận.', error: error.message });
  }
};

// 8. LẤY LỊCH SỬ TIẾN ĐỘ & TRẠNG THÁI CÔNG VIỆC (Bảng 2.16: GET /api/director/tasks/:id/history)
export const getDirectorTaskHistory = async (req, res) => {
  try {
    const taskId = req.params.id;

    const [progressHistory] = await db.query(
      `SELECT h.id, h.task_id, h.user_id, h.progress, h.description, h.created_at,
              u.full_name AS user_name
       FROM task_progress_history h
       LEFT JOIN users u ON h.user_id = u.id
       WHERE h.task_id = ?
       ORDER BY h.created_at DESC, h.id DESC`,
      [taskId]
    );

    const [statusHistory] = await db.query(
      `SELECT s.id, s.task_id, s.old_status, s.new_status, s.changed_by, s.changed_at,
              u.full_name AS user_name
       FROM task_status_history s
       LEFT JOIN users u ON s.changed_by = u.id
       WHERE s.task_id = ?
       ORDER BY s.changed_at DESC, s.id DESC`,
      [taskId]
    );

    const [reviews] = await db.query(
      `SELECT r.id, r.task_id, r.reviewer_id, r.status, r.note, r.reviewed_at,
              u.full_name AS reviewer_name
       FROM task_reviews r
       LEFT JOIN users u ON r.reviewer_id = u.id
       WHERE r.task_id = ?
       ORDER BY r.reviewed_at DESC, r.id DESC`,
      [taskId]
    );

    return res.status(200).json({
      success: true,
      progressHistory,
      statusHistory,
      reviews,
    });
  } catch (error) {
    console.error('Lỗi getDirectorTaskHistory:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi tải lịch sử công việc.' });
  }
};