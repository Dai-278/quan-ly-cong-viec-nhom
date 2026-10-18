import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../../config/db.js';

const router = express.Router();

// GET /api/admin/users - Lấy danh sách toàn bộ người dùng (Đã tối ưu linh hoạt)
router.get('/users', async (req, res) => {
  try {
    // Dùng SELECT * để tránh lỗi nếu DB thiếu cột created_at hay full_name
    const [users] = await db.query('SELECT * FROM users ORDER BY id DESC');
    console.log('==> [DEBUG API] Danh sách users lấy thành công từ MySQL:', users.length, 'bản ghi');
    return res.status(200).json(users);
  } catch (error) {
    console.error('Lỗi khi SELECT bảng users:', error.message);
    
    // Tự động kiểm tra nếu bảng tên là user (số ít)
    try {
      const [usersSingle] = await db.query('SELECT * FROM user ORDER BY id DESC');
      return res.status(200).json(usersSingle);
    } catch (errSingle) {
      return res.status(500).json({ 
        message: 'Lỗi truy vấn cơ sở dữ liệu: ' + error.message 
      });
    }
  }
});

// POST /api/admin/users - Tạo người dùng mới (FR-03 / SRS 11.3)
router.post('/users', async (req, res) => {
  try {
    const { username, email, password, full_name, role } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Tên đăng nhập và mật khẩu là bắt buộc.' });
    }

    // 1. Kiểm tra trùng username hoặc email
    const [existing] = await db.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email || username]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Tên đăng nhập hoặc Email này đã tồn tại trong hệ thống!' });
    }

    // 2. Hash mật khẩu
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 3. Chuẩn hóa Role
    let mapRole = 'NhanVien';
    if (role === 'Giám đốc' || role === 'GiamDoc' || role === 'GIAM_DOC') mapRole = 'GiamDoc';
    else if (role === 'Admin' || role === 'ADMIN') mapRole = 'Admin';

    const userEmail = email || `${username}@gmail.com`;
    const userFullName = full_name || username;

    // 4. Lưu vào Database (Dùng số 1 cho status đại diện ACTIVE)
    const [result] = await db.query(
      'INSERT INTO users (username, email, password, full_name, role, status) VALUES (?, ?, ?, ?, ?, ?)',
      [username, userEmail, hashedPassword, userFullName, mapRole, 1]
    );

    return res.status(201).json({
      message: 'Tạo tài khoản thành công!',
      userId: result.insertId
    });

  } catch (error) {
    console.error('Lỗi khi thêm user:', error);
    return res.status(500).json({ message: 'Lỗi MySQL: ' + (error.sqlMessage || error.message) });
  }
});

// PATCH /api/admin/users/:id/status - Khóa / Mở khóa tài khoản (BR-10 & FR-03)
router.patch('/users/:id/status', async (req, res) => {
  try {
    const userId = req.params.id;
    const { status } = req.body; 

    // Chuyển đổi trạng thái chữ sang số (0 = Khóa, 1 = Hoạt động)
    const numericStatus = (status === 'LOCKED' || status === 'INACTIVE' || status === 0 || status === '0') ? 0 : 1;

    await db.query('UPDATE users SET status = ? WHERE id = ?', [numericStatus, userId]);

    return res.status(200).json({ message: `Cập nhật trạng thái tài khoản #${userId} thành công!` });
  } catch (error) {
    console.error('Lỗi đổi trạng thái user:', error);
    return res.status(500).json({ message: 'Lỗi server khi đổi trạng thái tài khoản.' });
  }
});

// GET /api/admin/departments - Lấy danh sách phòng ban
router.get('/departments', async (req, res) => {
  try {
    const [departments] = await db.query('SELECT * FROM departments ORDER BY id DESC');
    return res.status(200).json(departments);
  } catch (error) {
    return res.status(200).json([]);
  }
});

// POST /api/admin/departments - Thêm phòng ban mới
router.post('/departments', async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ message: 'Tên phòng ban không được để trống.' });

    const [result] = await db.query(
      'INSERT INTO departments (name, description) VALUES (?, ?)',
      [name, description || '']
    );

    return res.status(201).json({ message: 'Tạo phòng ban thành công!', id: result.insertId });
  } catch (error) {
    console.error('Lỗi tạo phòng ban:', error);
    return res.status(500).json({ message: 'Lỗi server khi tạo phòng ban.' });
  }
});

export default router;