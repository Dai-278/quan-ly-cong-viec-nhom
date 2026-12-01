import db from '../../config/db.js';

// Hàm phụ trợ: Lấy đúng ID của user từ JWT token (hỗ trợ mọi cấu trúc payload)
const getCurrentUserId = async (req) => {
  const directId = req.user?.id || req.user?.userId || req.user?.user_id || req.user?.sub;
  if (directId && !isNaN(Number(directId))) {
    return Number(directId);
  }

  // Dự phòng: tra ID từ email hoặc username trong token
  const identifier = req.user?.email || req.user?.username;
  if (identifier) {
    const [rows] = await db.query(
      `SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1`,
      [identifier, identifier]
    );
    if (rows.length > 0) return rows[0].id;
  }
  return null;
};

// Hàm phụ trợ: Tự động xác định tên cột người được giao & người tạo trong bảng tasks
const getTaskColumnNames = async () => {
  const [cols] = await db.query('SHOW COLUMNS FROM tasks');
  const colNames = cols.map((c) => c.Field);

  const assigneeCol =
    ['assigned_to', 'assignee_id', 'user_id', 'employee_id'].find((c) => colNames.includes(c)) ||
    'assigned_to';

  const creatorCol =
    ['created_by', 'creator_id', 'director_id', 'assigner_id'].find((c) => colNames.includes(c)) ||
    null;

  return { colNames, assigneeCol, creatorCol };
};

// 1. Lấy danh sách công việc được giao cho Nhân viên đang đăng nhập
export const getMyTasks = async (req, res) => {
  try {
    const userId = await getCurrentUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Không xác định được thông tin người dùng từ token.' });
    }

    const { assigneeCol, creatorCol } = await getTaskColumnNames();

    const creatorSelect = creatorCol ? `u.full_name AS creator_name` : `'Giám đốc' AS creator_name`;
    const creatorJoin = creatorCol ? `LEFT JOIN users u ON t.${creatorCol} = u.id` : '';

    const [tasks] = await db.query(
      `SELECT t.*, ${creatorSelect}
       FROM tasks t
       ${creatorJoin}
       WHERE t.${assigneeCol} = ?
       ORDER BY t.id DESC`,
      [userId]
    );

    return res.status(200).json({ tasks });
  } catch (error) {
    console.error('Lỗi getMyTasks:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách công việc: ' + error.message });
  }
};

// 2. Lấy chi tiết 1 công việc + lịch sử nộp bài + bình luận (task_comments)
export const getTaskDetail = async (req, res) => {
  try {
    const userId = await getCurrentUserId(req);
    const taskId = req.params.id;
    const { assigneeCol, creatorCol } = await getTaskColumnNames();

    const creatorSelect = creatorCol ? `u.full_name AS creator_name` : `'Giám đốc' AS creator_name`;
    const creatorJoin = creatorCol ? `LEFT JOIN users u ON t.${creatorCol} = u.id` : '';

    const [rows] = await db.query(
      `SELECT t.*, ${creatorSelect}
       FROM tasks t
       ${creatorJoin}
       WHERE t.id = ? AND t.${assigneeCol} = ?`,
      [taskId, userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc hoặc bạn không có quyền truy cập.' });
    }

    let submissions = [];
    try {
      const [subRows] = await db.query(
        `SELECT * FROM task_submissions WHERE task_id = ? ORDER BY id DESC`,
        [taskId]
      );
      submissions = subRows;
    } catch {
      submissions = [];
    }

    let comments = [];
    try {
      const [cmtRows] = await db.query(
        `SELECT c.id, c.task_id, c.user_id, c.content, c.created_at,
                u.full_name AS user_name, u.role AS user_role
         FROM task_comments c
         LEFT JOIN users u ON c.user_id = u.id
         WHERE c.task_id = ?
         ORDER BY c.created_at ASC, c.id ASC`,
        [taskId]
      );
      comments = cmtRows;
    } catch {
      comments = [];
    }

    return res.status(200).json({
      task: {
        ...rows[0],
        submissions,
        comments,
      },
    });
  } catch (error) {
    console.error('Lỗi getTaskDetail:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy chi tiết công việc.' });
  }
};

// 3. Cập nhật tiến độ % công việc
export const updateTaskProgress = async (req, res) => {
  try {
    const userId = await getCurrentUserId(req);
    const taskId = req.params.id;
    const { progress } = req.body;

    const numericProgress = Number(progress);
    if (isNaN(numericProgress) || numericProgress < 0 || numericProgress > 100) {
      return res.status(422).json({ message: 'Tiến độ phải là số từ 0 đến 100.' });
    }

    const { assigneeCol } = await getTaskColumnNames();
    const [rows] = await db.query(
      `SELECT id, status FROM tasks WHERE id = ? AND ${assigneeCol} = ?`,
      [taskId, userId]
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

    await db.query(`UPDATE tasks SET progress = ? WHERE id = ?`, [numericProgress, taskId]);

    return res.status(200).json({
      message: 'Cập nhật tiến độ thành công.',
      progress: numericProgress,
    });
  } catch (error) {
    console.error('Lỗi updateTaskProgress:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi cập nhật tiến độ.' });
  }
};

// 4. Gửi kết quả công việc để Giám đốc kiểm tra + REAL-TIME + LƯU NOTIFICATIONS
export const submitTaskResult = async (req, res) => {
  try {
    const userId = await getCurrentUserId(req);
    const taskId = req.params.id;
    const { submission_content, proof_link, proof_label } = req.body;

    if (!submission_content || !submission_content.trim()) {
      return res.status(422).json({ message: 'Vui lòng nhập nội dung báo cáo kết quả.' });
    }

    const { colNames, assigneeCol } = await getTaskColumnNames();
    const [rows] = await db.query(
      `SELECT id, task_code, title, status FROM tasks WHERE id = ? AND ${assigneeCol} = ?`,
      [taskId, userId]
    );

    if (rows.length === 0) {
      return res.status(403).json({ message: 'Bạn không phải người được giao công việc này.' });
    }

    const taskInfo = rows[0];
    if (taskInfo.status === 'COMPLETED') {
      return res.status(409).json({ message: 'Công việc đã hoàn thành, không cần nộp lại.' });
    }
    if (taskInfo.status === 'CHO_KIEM_TRA') {
      return res.status(409).json({ message: 'Kết quả đã được gửi và đang chờ Giám đốc kiểm tra.' });
    }

    try {
      await db.query(
        `INSERT INTO task_submissions (task_id, submitted_by, submission_content, proof_link, proof_label)
         VALUES (?, ?, ?, ?, ?)`,
        [taskId, userId, submission_content.trim(), proof_link || null, proof_label || null]
      );
    } catch (subErr) {
      console.warn('Lưu ý bảng task_submissions:', subErr.message);
    }

    const extraUpdates = [];
    const extraParams = [];
    if (colNames.includes('submission_content')) {
      extraUpdates.push('submission_content = ?');
      extraParams.push(submission_content.trim());
    }
    if (colNames.includes('proof_link')) {
      extraUpdates.push('proof_link = ?');
      extraParams.push(proof_link || null);
    }
    if (colNames.includes('proof_label')) {
      extraUpdates.push('proof_label = ?');
      extraParams.push(proof_label || null);
    }

    const extraSql = extraUpdates.length > 0 ? `, ${extraUpdates.join(', ')}` : '';

    await db.query(
      `UPDATE tasks SET status = 'CHO_KIEM_TRA', progress = 100${extraSql} WHERE id = ?`,
      [...extraParams, taskId]
    );

    const submitterName = req.user?.full_name || req.user?.username || 'Nhân viên';
    const notifTitle = 'Có bài nộp mới chờ kiểm tra';
    const notifMessage = `${submitterName} vừa nộp kết quả công việc [${taskInfo.task_code || '#' + taskId}]: ${taskInfo.title}`;

    try {
      const [directors] = await db.query(`SELECT id FROM users WHERE LOWER(role) IN ('director', 'admin', 'giam_doc')`);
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
        createdAt: new Date()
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
    const taskId = req.params.id;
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
    const userId = await getCurrentUserId(req);
    const taskId = Number(req.params.id);
    const { content } = req.body;

    if (!userId) {
      return res.status(401).json({ message: 'Không xác định được tài khoản đang đăng nhập.' });
    }
    if (!content || !content.trim()) {
      return res.status(422).json({ message: 'Vui lòng nhập nội dung bình luận.' });
    }

    const [insertResult] = await db.query(
      `INSERT INTO task_comments (task_id, user_id, content) VALUES (?, ?, ?)`,
      [taskId, userId, content.trim()]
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