import db from '../../config/db.js';

// Lấy id, role và department_id của user hiện tại
const getCurrentUserContext = async (req) => {
  const directId = req.user?.id || req.user?.userId || req.user?.user_id || req.user?.sub;
  if (directId && !isNaN(Number(directId))) {
    const [rows] = await db.query(
      `SELECT id, full_name, role, department_id FROM users WHERE id = ? LIMIT 1`,
      [Number(directId)]
    );
    if (rows.length > 0) return rows[0];
  }

  const identifier = req.user?.email || req.user?.username;
  if (identifier) {
    const [rows] = await db.query(
      `SELECT id, full_name, role, department_id FROM users WHERE email = ? OR username = ? LIMIT 1`,
      [identifier, identifier]
    );
    if (rows.length > 0) return rows[0];
  }
  return null;
};

// Kiểm tra quyền truy cập bình luận theo vai trò và phòng ban
const verifyTaskCommentAccess = async (userCtx, taskId) => {
  const role = (userCtx.role || '').toUpperCase();
  const isDirectorOrAdmin = ['GIAMDOC', 'GIAM_DOC', 'DIRECTOR', 'ADMIN'].includes(role);

  const [tasks] = await db.query(`SELECT id, department_id FROM tasks WHERE id = ? LIMIT 1`, [taskId]);
  if (tasks.length === 0) {
    return { allowed: false, status: 404, message: 'Không tìm thấy công việc.' };
  }

  if (!isDirectorOrAdmin && Number(tasks[0].department_id) !== Number(userCtx.department_id)) {
    return { allowed: false, status: 403, message: 'Bạn không thuộc phòng ban phụ trách công việc này.' };
  }

  return { allowed: true };
};

// Ghi lịch sử trạng thái công việc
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

// 1. Lấy danh sách công việc được giao cho phòng ban của Nhân viên đang đăng nhập
export const getMyTasks = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được thông tin người dùng từ token.' });
    }

    if (!userCtx.department_id) {
      return res.status(200).json({ tasks: [] });
    }

    const [tasks] = await db.query(
      `SELECT
         t.*,
         u.full_name AS creator_name,
         d.name AS department_name,
         latest_rev.note AS review_note,
         latest_rev.status AS review_status
       FROM tasks t
       LEFT JOIN users u ON t.created_by = u.id
       LEFT JOIN departments d ON t.department_id = d.id
       LEFT JOIN (
         SELECT tr1.*
         FROM task_reviews tr1
         INNER JOIN (
           SELECT task_id, MAX(id) AS max_id
           FROM task_reviews
           GROUP BY task_id
         ) tr2 ON tr1.id = tr2.max_id
       ) latest_rev ON t.id = latest_rev.task_id
       WHERE t.department_id = ?
       ORDER BY t.id DESC`,
      [userCtx.department_id]
    );

    return res.status(200).json({ tasks });
  } catch (error) {
    console.error('Lỗi getMyTasks:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách công việc: ' + error.message });
  }
};

// 2. Lấy chi tiết 1 công việc + lịch sử nộp bài + phản hồi duyệt + lịch sử tiến độ + lịch sử trạng thái + bình luận
export const getTaskDetail = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được thông tin người dùng từ token.' });
    }

    const taskId = req.params.id;

    const [rows] = await db.query(
      `SELECT
         t.*,
         u.full_name AS creator_name,
         d.name AS department_name
       FROM tasks t
       LEFT JOIN users u ON t.created_by = u.id
       LEFT JOIN departments d ON t.department_id = d.id
       WHERE t.id = ? AND t.department_id = ?`,
      [taskId, userCtx.department_id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc hoặc bạn không có quyền truy cập.' });
    }

    const [submissions] = await db.query(
      `SELECT s.*, u.full_name AS submitter_name
       FROM task_submissions s
       LEFT JOIN users u ON s.submitted_by = u.id
       WHERE s.task_id = ?
       ORDER BY s.id DESC`,
      [taskId]
    );

    const [reviews] = await db.query(
      `SELECT r.*, u.full_name AS reviewer_name
       FROM task_reviews r
       LEFT JOIN users u ON r.reviewer_id = u.id
       WHERE r.task_id = ?
       ORDER BY r.id DESC`,
      [taskId]
    );

    const [progressHistory] = await db.query(
      `SELECT h.*, u.full_name AS user_name
       FROM task_progress_history h
       LEFT JOIN users u ON h.user_id = u.id
       WHERE h.task_id = ?
       ORDER BY h.id DESC`,
      [taskId]
    );

    const [statusHistory] = await db.query(
      `SELECT s.*, u.full_name AS user_name
       FROM task_status_history s
       LEFT JOIN users u ON s.changed_by = u.id
       WHERE s.task_id = ?
       ORDER BY s.id DESC`,
      [taskId]
    );

    const [comments] = await db.query(
      `SELECT c.id, c.task_id, c.user_id, c.content, c.created_at,
              u.full_name AS user_name, u.role AS user_role
       FROM task_comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.task_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [taskId]
    );

    return res.status(200).json({
      task: {
        ...rows[0],
        review_note: reviews[0]?.note || null,
        submissions,
        reviews,
        progressHistory,
        statusHistory,
        comments,
      },
    });
  } catch (error) {
    console.error('Lỗi getTaskDetail:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy chi tiết công việc.' });
  }
};

// 3. Cập nhật tiến độ % công việc + ghi task_progress_history & task_status_history (Mục 2.2.5 & 2.3.8)
export const updateTaskProgress = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được thông tin người dùng từ token.' });
    }

    const taskId = req.params.id;
    const { progress, description } = req.body;

    const numericProgress = Number(progress);
    if (isNaN(numericProgress) || numericProgress < 0 || numericProgress > 100) {
      return res.status(422).json({ message: 'Tiến độ phải là số từ 0 đến 100.' });
    }

    const [rows] = await db.query(
      `SELECT id, status FROM tasks WHERE id = ? AND department_id = ?`,
      [taskId, userCtx.department_id]
    );

    if (rows.length === 0) {
      return res.status(403).json({ message: 'Bạn không có quyền cập nhật công việc này.' });
    }

    const currentStatus = rows[0].status;
    if (currentStatus === 'COMPLETED' || currentStatus === 'CHO_KIEM_TRA') {
      return res.status(409).json({
        message: 'Công việc đang chờ kiểm tra hoặc đã hoàn thành, không thể tự ý sửa tiến độ.',
      });
    }

    // Bảng 2.7: Từ Chờ thực hiện (PENDING) bắt đầu xử lý -> Đang thực hiện (IN_PROGRESS)
    const nextStatus = currentStatus === 'PENDING' ? 'IN_PROGRESS' : currentStatus;

    await db.query(
      `UPDATE tasks SET progress = ?, status = ? WHERE id = ?`,
      [numericProgress, nextStatus, taskId]
    );

    await db.query(
      `INSERT INTO task_progress_history (task_id, user_id, progress, description)
       VALUES (?, ?, ?, ?)`,
      [
        taskId,
        userCtx.id,
        numericProgress,
        description?.trim() || `Cập nhật tiến độ công việc đạt ${numericProgress}%`,
      ]
    );

    if (nextStatus !== currentStatus) {
      await logTaskStatusHistory(taskId, currentStatus, nextStatus, userCtx.id);
    }

    return res.status(200).json({
      message: 'Cập nhật tiến độ thành công.',
      progress: numericProgress,
      status: nextStatus,
    });
  } catch (error) {
    console.error('Lỗi updateTaskProgress:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi cập nhật tiến độ.' });
  }
};

// 4. Gửi kết quả công việc để Giám đốc kiểm tra (Mục 2.2.6 & 2.3.9)
export const submitTaskResult = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được thông tin người dùng từ token.' });
    }

    const userId = userCtx.id;
    const taskId = req.params.id;
    const { submission_content, proof_link, proof_label } = req.body;

    if (!submission_content || !submission_content.trim()) {
      return res.status(422).json({ message: 'Vui lòng nhập nội dung báo cáo kết quả.' });
    }

    const [rows] = await db.query(
      `SELECT id, task_code, title, status FROM tasks WHERE id = ? AND department_id = ?`,
      [taskId, userCtx.department_id]
    );

    if (rows.length === 0) {
      return res.status(403).json({ message: 'Bạn không thuộc phòng ban được giao công việc này.' });
    }

    const taskInfo = rows[0];
    if (taskInfo.status === 'COMPLETED') {
      return res.status(409).json({ message: 'Công việc đã hoàn thành, không cần nộp lại.' });
    }
    if (taskInfo.status === 'CHO_KIEM_TRA') {
      return res.status(409).json({ message: 'Kết quả đã được gửi và đang chờ Giám đốc kiểm tra.' });
    }

    await db.query(
      `INSERT INTO task_submissions (task_id, submitted_by, submission_content, proof_link, proof_label)
       VALUES (?, ?, ?, ?, ?)`,
      [taskId, userId, submission_content.trim(), proof_link || null, proof_label || null]
    );

    await db.query(
      `UPDATE tasks SET status = 'CHO_KIEM_TRA', progress = 100 WHERE id = ?`,
      [taskId]
    );

    await logTaskStatusHistory(taskId, taskInfo.status, 'CHO_KIEM_TRA', userId);

    const submitterName = userCtx.full_name || req.user?.username || 'Nhân viên';
    const notifTitle = 'Có bài nộp mới chờ kiểm tra';
    const notifMessage = `${submitterName} vừa nộp kết quả công việc [${taskInfo.task_code || '#' + taskId}]: ${taskInfo.title}`;

    try {
      const [directors] = await db.query(
        `SELECT id FROM users WHERE status = 1 AND LOWER(role) IN ('director', 'admin', 'giam_doc', 'giamdoc')`
      );
      for (const dir of directors) {
        await db.query(
          `INSERT INTO notifications (user_id, task_id, type, title, message) VALUES (?, ?, 'TASK_SUBMITTED', ?, ?)`,
          [dir.id, taskId, notifTitle, notifMessage]
        );
      }
    } catch (notifErr) {
      console.warn('Lưu ý bảng notifications:', notifErr.message);
    }

    const io = req.app.get('io');
    if (io) {
      io.to('role_GiamDoc').emit('notification', {
        type: 'TASK_SUBMITTED',
        title: notifTitle,
        message: notifMessage,
        taskId: Number(taskId),
        createdAt: new Date(),
      });
    }

    return res.status(200).json({
      message: 'Gửi kết quả thành công. Công việc đã chuyển sang trạng thái Chờ kiểm tra.',
    });
  } catch (error) {
    console.error('Lỗi submitTaskResult:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi gửi kết quả công việc.' });
  }
};

// 5. Lấy danh sách bình luận của công việc
export const getTaskComments = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được tài khoản đang đăng nhập.' });
    }

    const taskId = Number(req.params.id);
    const access = await verifyTaskCommentAccess(userCtx, taskId);
    if (!access.allowed) {
      return res.status(access.status).json({ message: access.message });
    }

    const [comments] = await db.query(
      `SELECT c.id, c.task_id, c.user_id, c.content, c.created_at,
              u.full_name AS user_name, u.role AS user_role
       FROM task_comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.task_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [taskId]
    );
    return res.status(200).json({ comments });
  } catch (error) {
    console.error('Lỗi getTaskComments:', error);
    return res.status(500).json({ message: 'Lỗi khi tải bình luận: ' + error.message });
  }
};

// 6. Thêm bình luận mới vào bảng task_comments
export const addTaskComment = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    const taskId = Number(req.params.id);
    const { content } = req.body;

    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được tài khoản đang đăng nhập.' });
    }

    const access = await verifyTaskCommentAccess(userCtx, taskId);
    if (!access.allowed) {
      return res.status(access.status).json({ message: access.message });
    }

    if (!content || !content.trim()) {
      return res.status(422).json({ message: 'Vui lòng nhập nội dung bình luận.' });
    }

    const [insertResult] = await db.query(
      `INSERT INTO task_comments (task_id, user_id, content) VALUES (?, ?, ?)`,
      [taskId, userCtx.id, content.trim()]
    );

    const [rows] = await db.query(
      `SELECT c.id, c.task_id, c.user_id, c.content, c.created_at,
              u.full_name AS user_name, u.role AS user_role
       FROM task_comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`,
      [insertResult.insertId]
    );

    return res.status(201).json({
      message: 'Đã gửi bình luận.',
      comment: rows[0],
    });
  } catch (error) {
    console.error('Lỗi addTaskComment:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi gửi bình luận: ' + error.message });
  }
};

// 7. Lấy danh sách thông báo của Nhân viên (Bảng 2.16: GET /api/employee/notifications)
export const getMyNotifications = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được tài khoản.' });
    }

    const [notifications] = await db.query(
      `SELECT id, user_id, task_id, type, title, message, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC`,
      [userCtx.id]
    );

    return res.status(200).json({ success: true, notifications });
  } catch (error) {
    console.error('Lỗi getMyNotifications:', error);
    return res.status(500).json({ message: 'Lỗi khi tải thông báo.' });
  }
};

// 8. Đánh dấu thông báo đã đọc (Bảng 2.16: PATCH /api/employee/notifications/:id/read)
export const markNotificationRead = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được tài khoản.' });
    }

    await db.query(
      `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
      [req.params.id, userCtx.id]
    );

    return res.status(200).json({ success: true, message: 'Đã đánh dấu đã đọc.' });
  } catch (error) {
    console.error('Lỗi markNotificationRead:', error);
    return res.status(500).json({ message: 'Lỗi cập nhật trạng thái thông báo.' });
  }
};

// 9. Lấy lịch sử tiến độ và trạng thái công việc (Bảng 2.16: GET /api/employee/tasks/:id/history)
export const getEmployeeTaskHistory = async (req, res) => {
  try {
    const userCtx = await getCurrentUserContext(req);
    if (!userCtx?.id) {
      return res.status(401).json({ message: 'Không xác định được tài khoản.' });
    }

    const taskId = req.params.id;
    const [taskCheck] = await db.query(
      `SELECT id FROM tasks WHERE id = ? AND department_id = ? LIMIT 1`,
      [taskId, userCtx.department_id]
    );
    if (taskCheck.length === 0) {
      return res.status(403).json({ message: 'Bạn không có quyền xem lịch sử công việc này.' });
    }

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

    return res.status(200).json({
      success: true,
      progressHistory,
      statusHistory,
    });
  } catch (error) {
    console.error('Lỗi getEmployeeTaskHistory:', error);
    return res.status(500).json({ message: 'Lỗi khi tải lịch sử công việc.' });
  }
};