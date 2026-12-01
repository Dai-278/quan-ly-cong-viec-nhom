import db from '../../config/db.js';

// 0. Lấy danh sách Nhân viên cho Dropdown Modal
export const getEmployees = async (req, res) => {
  try {
    const [employees] = await db.query(
      `SELECT id, full_name 
       FROM users 
       WHERE LOWER(role) IN ('nhanvien', 'nhan_vien', 'employee')`
    );

    return res.status(200).json({
      success: true,
      data: employees
    });
  } catch (error) {
    console.error('Lỗi getEmployees:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách nhân viên', error });
  }
};

// 1. Lấy danh sách tiến độ công việc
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
        u.full_name AS manager,
        d.name AS department_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      ORDER BY t.created_at DESC
    `);

    return res.status(200).json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Lỗi getProjects:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách tiến độ công việc', error });
  }
};

// 1b. Lấy danh sách toàn bộ công việc kèm Người thực hiện & Bài nộp
export const getTasks = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        t.id,
        t.task_code,
        t.title,
        t.description,
        t.assigned_to,
        t.progress,
        t.due_date AS deadline,
        t.due_date,
        CASE 
          WHEN t.status IN ('COMPLETED', 'HOAN_THANH') THEN 'COMPLETED'
          WHEN t.status IN ('CHO_KIEM_TRA', 'CHO_DUYET') THEN 'CHO_KIEM_TRA'
          WHEN t.due_date < CURDATE() THEN 'QUA_HAN'
          ELSE t.status
        END AS status,
        u.full_name AS assignee_name,
        u.username AS assignee_username,
        d.id AS department_id,
        d.name AS department_name,
        s.submission_content,
        s.proof_link,
        s.proof_label,
        DATE_FORMAT(s.submitted_at, '%d/%m/%Y %H:%i') AS submitted_at
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN (
        SELECT ts1.*
        FROM task_submissions ts1
        INNER JOIN (
          SELECT task_id, MAX(submitted_at) AS max_sub
          FROM task_submissions
          GROUP BY task_id
        ) ts2 ON ts1.task_id = ts2.task_id AND ts1.submitted_at = ts2.max_sub
      ) s ON t.id = s.task_id
      ORDER BY t.created_at DESC
    `);

    return res.status(200).json(rows);
  } catch (error) {
    console.error('Lỗi getTasks chuẩn SRS:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách công việc', error });
  }
};

// 2. Khởi tạo công việc / dự án mới
export const createProject = async (req, res) => {
  try {
    const { title, description, assigned_to, due_date } = req.body;
    const created_by = req.user?.id || 1;
    const task_code = 'PRJ-' + Math.floor(100 + Math.random() * 900);

    const [result] = await db.query(
      `INSERT INTO tasks (task_code, title, description, assigned_to, created_by, due_date, status, progress) 
       VALUES (?, ?, ?, ?, ?, ?, 'IN_PROGRESS', 0)`,
      [task_code, title, description || '', Number(assigned_to), created_by, due_date]
    );

    // Bắn thông báo Real-time tới nhân viên
    const io = req.app.get('io');
    if (io && assigned_to) {
      io.to(`user_${assigned_to}`).emit('notification', {
        type: 'NEW_TASK',
        title: 'Dự án / Công việc mới',
        message: `Giám đốc vừa giao cho bạn nhiệm vụ [${task_code}]: ${title}`,
        taskId: result.insertId,
        createdAt: new Date()
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Tạo công việc thành công',
      taskId: result.insertId
    });
  } catch (error) {
    console.error('Lỗi createProject:', error);
    return res.status(500).json({ message: 'Lỗi khi tạo công việc', error });
  }
};

// 3. Tạo và Phân công Công việc (Modal Popup) + REAL-TIME
export const createTask = async (req, res) => {
  try {
    const { title, description, assigned_to, due_date } = req.body;
    const created_by = req.user?.id || 1;
    const task_code = 'TSK-' + Math.floor(100 + Math.random() * 900);

    const [result] = await db.query(
      `INSERT INTO tasks (task_code, title, description, assigned_to, created_by, due_date, status, progress) 
       VALUES (?, ?, ?, ?, ?, ?, 'IN_PROGRESS', 0)`,
      [task_code, title, description || '', Number(assigned_to), created_by, due_date]
    );

    // Bắn thông báo Real-time tới đúng nhân viên được giao
    const io = req.app.get('io');
    if (io && assigned_to) {
      io.to(`user_${assigned_to}`).emit('notification', {
        type: 'NEW_TASK',
        title: 'Công việc mới được giao',
        message: `Giám đốc vừa giao cho bạn nhiệm vụ [${task_code}]: ${title}`,
        taskId: result.insertId,
        createdAt: new Date()
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Tạo và phân công công việc thành công',
      taskId: result.insertId
    });
  } catch (error) {
    console.error('Lỗi createTask:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi phân công công việc', error });
  }
};

// 3b. Cập nhật / Sửa thông tin công việc
export const updateTask = async (req, res) => {
  try {
    const taskId = req.params.id;
    const { title, description, assigned_to, deadline, due_date } = req.body;
    const taskDueDate = deadline || due_date;

    if (!title || !assigned_to || !taskDueDate) {
      return res.status(400).json({ message: 'Tiêu đề, người thực hiện và hạn chót là bắt buộc.' });
    }

    const [result] = await db.query(
      `UPDATE tasks 
       SET title = ?, description = ?, assigned_to = ?, due_date = ? 
       WHERE id = ?`,
      [title, description || '', Number(assigned_to), taskDueDate, taskId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc cần sửa.' });
    }

    await db.query(
      `UPDATE task_submissions 
       SET submitted_by = ? 
       WHERE task_id = ?`,
      [Number(assigned_to), taskId]
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin công việc thành công!'
    });
  } catch (error) {
    console.error('Lỗi updateTask:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi sửa công việc', error });
  }
};

// 3c. Xóa công việc
export const deleteTask = async (req, res) => {
  try {
    const taskId = req.params.id;

    await db.query(`DELETE FROM task_reviews WHERE task_id = ?`, [taskId]);
    await db.query(`DELETE FROM task_submissions WHERE task_id = ?`, [taskId]);
    const [result] = await db.query(`DELETE FROM tasks WHERE id = ?`, [taskId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc cần xóa.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Xóa công việc thành công!'
    });
  } catch (error) {
    console.error('Lỗi deleteTask:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi xóa công việc', error });
  }
};

// 4. Kiểm tra & Duyệt kết quả công việc + REAL-TIME
export const reviewTaskResult = async (req, res) => {
  try {
    const taskId = req.params.id || req.body.task_id;
    const { approved, status, note } = req.body;
    const reviewer_id = req.user?.id || 1;

    if (!taskId) {
      return res.status(400).json({ message: 'Thiếu mã hoặc ID công việc (task_id)' });
    }

    const isApproved = approved === true || status === 'COMPLETED' || status === 'APPROVED';
    const newStatus = isApproved ? 'COMPLETED' : 'IN_PROGRESS';
    const newProgress = isApproved ? 100 : 50;
    const reviewStatus = isApproved ? 'APPROVED' : 'REJECTED';

    await db.query(
      `UPDATE tasks 
       SET status = ?, progress = ? 
       WHERE id = ? OR task_code = ?`,
      [newStatus, newProgress, taskId, taskId]
    );

    const [taskRows] = await db.query(
      `SELECT id, task_code, title, assigned_to FROM tasks WHERE id = ? OR task_code = ? LIMIT 1`,
      [taskId, taskId]
    );

    if (taskRows.length > 0) {
      const taskInfo = taskRows[0];
      await db.query(
        `INSERT INTO task_reviews (task_id, reviewer_id, status, note) 
         VALUES (?, ?, ?, ?)`,
        [taskInfo.id, reviewer_id, reviewStatus, note || (isApproved ? 'Xác nhận Đạt' : 'Chưa đạt - Yêu cầu sửa')]
      );

      // Bắn thông báo Real-time tới nhân viên thực hiện task
      const io = req.app.get('io');
      if (io && taskInfo.assigned_to) {
        io.to(`user_${taskInfo.assigned_to}`).emit('notification', {
          type: isApproved ? 'TASK_APPROVED' : 'TASK_REJECTED',
          title: isApproved ? 'Công việc đã được duyệt!' : 'Yêu cầu chỉnh sửa lại công việc',
          message: isApproved
            ? `Nhiệm vụ [${taskInfo.task_code}] "${taskInfo.title}" đã được Giám đốc nghiệm thu Đạt.`
            : `Nhiệm vụ [${taskInfo.task_code}] cần chỉnh sửa lại. Ghi chú: ${note || 'Chưa đạt yêu cầu'}`,
          taskId: taskInfo.id,
          createdAt: new Date()
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: isApproved ? 'Đã duyệt công việc Đạt & Hoàn thành' : 'Đã yêu cầu nhân viên sửa lại'
    });
  } catch (error) {
    console.error('Lỗi reviewTaskResult:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi duyệt kết quả', error });
  }
};

// 5. Thống kê Dashboard & Báo cáo Realtime
export const getDashboard = async (req, res) => {
  try {
    const [counts] = await db.query(`
      SELECT 
        COUNT(*) AS totalTasks,
        SUM(CASE WHEN status = 'IN_PROGRESS' AND (due_date >= CURDATE() OR due_date IS NULL) THEN 1 ELSE 0 END) AS inProgress,
        SUM(CASE WHEN status IN ('CHO_KIEM_TRA', 'CHO_DUYET') THEN 1 ELSE 0 END) AS pendingReview,
        SUM(CASE WHEN status IN ('COMPLETED', 'HOAN_THANH') THEN 1 ELSE 0 END) AS completed
      FROM tasks
    `);

    // Lấy danh sách chi tiết các công việc quá hạn
    const [overdueTasks] = await db.query(`
      SELECT 
        t.id,
        t.task_code,
        t.title,
        DATE_FORMAT(t.due_date, '%d/%m/%Y') AS due_date_str,
        DATEDIFF(CURDATE(), t.due_date) AS overdue_days,
        u.full_name AS assignee_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.status NOT IN ('COMPLETED', 'HOAN_THANH', 'CHO_KIEM_TRA', 'CHO_DUYET')
        AND t.due_date < CURDATE()
      ORDER BY t.due_date ASC
    `);

    const [pendingReviewTasks] = await db.query(`
      SELECT 
        t.id AS rawId,
        t.task_code AS id,
        t.title,
        u_assign.full_name AS submitter,
        DATE_FORMAT(s.submitted_at, '%d/%m/%Y %h:%i %p') AS submitted_at,
        s.submission_content,
        s.proof_link,
        s.proof_label
      FROM tasks t
      JOIN users u_assign ON t.assigned_to = u_assign.id
      LEFT JOIN (
        SELECT ts1.*
        FROM task_submissions ts1
        INNER JOIN (
          SELECT task_id, MAX(submitted_at) AS max_sub
          FROM task_submissions
          GROUP BY task_id
        ) ts2 ON ts1.task_id = ts2.task_id AND ts1.submitted_at = ts2.max_sub
      ) s ON t.id = s.task_id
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
        pendingReviewTasks
      }
    });
  } catch (error) {
    console.error('Lỗi getDashboard:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy dữ liệu Dashboard', error });
  }
};