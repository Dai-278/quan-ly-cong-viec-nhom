import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../../config/db.js';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';

const router = express.Router();

// Áp dụng xác thực JWT và kiểm tra quyền Admin cho toàn bộ route quản trị
router.use(authenticate, authorize('Admin'));

// GET /api/admin/users - Lấy danh sách toàn bộ người dùng (kèm tên Phòng Ban)
router.get('/users', async (req, res) => {
  try {
    const query = `
      SELECT u.*, d.name AS department_name 
      FROM users u 
      LEFT JOIN departments d ON u.department_id = d.id 
      ORDER BY u.id DESC
    `;
    const [users] = await db.query(query);
    return res.status(200).json(users);
  } catch (error) {
    console.error('Lỗi khi SELECT bảng users:', error.message);
    return res.status(500).json({ message: 'Lỗi truy vấn cơ sở dữ liệu: ' + error.message });
  }
});

// GET /api/admin/departments - Lấy danh sách phòng ban
router.get('/departments', async (req, res) => {
  try {
    const [departments] = await db.query('SELECT * FROM departments ORDER BY id DESC');
    return res.status(200).json(departments);
  } catch (error) {
    console.error('Lỗi khi lấy danh sách phòng ban:', error.message);
    return res.status(200).json([]);
  }
});

// GET /api/admin/departments/:id/employees - LẤY DANH SÁCH NHÂN VIÊN THUỘC PHÒNG BAN
router.get('/departments/:id/employees', async (req, res) => {
  try {
    const param = req.params.id;
    const numericId = Number(param) || 0;

    const [employees] = await db.query(
      `SELECT 
        u.id, 
        u.full_name, 
        u.username, 
        u.email, 
        u.role,
        u.status,
        d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.department_id = ? 
          OR u.department_id = ?
          OR d.id = ?
          OR d.name = ?
       ORDER BY u.id DESC`,
      [numericId, param, numericId, param]
    );

    console.log(`==> [DEBUG] Lấy được ${employees.length} nhân viên cho phòng ban [${param}]`);

    return res.status(200).json({
      success: true,
      data: employees
    });
  } catch (error) {
    console.error('Lỗi lấy nhân viên phòng ban:', error);
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
});

// POST /api/admin/users - Tạo người dùng mới
router.post('/users', async (req, res) => {
  try {
    const { username, email, password, full_name, role, department_id } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Tên đăng nhập và mật khẩu là bắt buộc.' });
    }

    const [existing] = await db.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username.trim(), (email || username).trim()]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Tên đăng nhập hoặc Email này đã tồn tại trong hệ thống!' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password.trim(), salt);

    let mapRole = 'NhanVien';
    if (role === 'Giám đốc' || role === 'GiamDoc' || role === 'GIAM_DOC') mapRole = 'GiamDoc';
    else if (role === 'Admin' || role === 'ADMIN') mapRole = 'Admin';

    const userEmail = (email || `${username}@gmail.com`).trim();
    const userFullName = (full_name || username).trim();
    const deptId = mapRole === 'NhanVien' && department_id ? Number(department_id) : null;

    const [result] = await db.query(
      'INSERT INTO users (username, email, password, full_name, role, status, department_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [username.trim(), userEmail, hashedPassword, userFullName, mapRole, 1, deptId]
    );

    return res.status(201).json({ message: 'Tạo tài khoản thành công!', userId: result.insertId });
  } catch (error) {
    console.error('Lỗi khi thêm user:', error);
    return res.status(500).json({ message: 'Lỗi MySQL: ' + (error.sqlMessage || error.message) });
  }
});

// PATCH /api/admin/users/:id/status - Khóa / Mở khóa tài khoản
router.patch('/users/:id/status', async (req, res) => {
  try {
    const userId = req.params.id;
    const { status } = req.body;
    const numericStatus = (status === 'LOCKED' || status === 'INACTIVE' || status === 0 || status === '0') ? 0 : 1;

    await db.query('UPDATE users SET status = ? WHERE id = ?', [numericStatus, userId]);
    return res.status(200).json({ message: `Cập nhật trạng thái tài khoản #${userId} thành công!` });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi server khi đổi trạng thái tài khoản.' });
  }
});

// PUT /api/admin/users/:id - Cập nhật thông tin người dùng & Đặt lại mật khẩu mới (nếu có)
router.put('/users/:id', async (req, res) => {
  try {
    const userId = req.params.id;
    const { full_name, username, email, role, department_id, password } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({ message: 'Tên đăng nhập không được để trống.' });
    }

    const [existing] = await db.query(
      'SELECT id FROM users WHERE (username = ? OR email = ?) AND id != ?',
      [username.trim(), (email || username).trim(), userId]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Tên đăng nhập hoặc Email này đã thuộc về tài khoản khác!' });
    }

    let mapRole = 'NhanVien';
    if (role === 'Giám đốc' || role === 'GiamDoc' || role === 'GIAM_DOC') mapRole = 'GiamDoc';
    else if (role === 'Admin' || role === 'ADMIN') mapRole = 'Admin';

    const deptId = mapRole === 'NhanVien' ? (department_id ? Number(department_id) : null) : null;

    await db.query(
      'UPDATE users SET full_name = ?, username = ?, email = ?, role = ?, department_id = ? WHERE id = ?',
      [(full_name || username).trim(), username.trim(), (email || username).trim(), mapRole, deptId, userId]
    );

    if (password && password.trim() !== '') {
      if (password.trim().length < 6) {
        return res.status(422).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      }
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password.trim(), salt);
      await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);
    }

    return res.status(200).json({ message: 'Cập nhật thông tin tài khoản thành công!' });
  } catch (error) {
    console.error('Lỗi khi cập nhật user:', error);
    return res.status(500).json({ message: 'Lỗi server khi cập nhật tài khoản.' });
  }
});

// POST /api/admin/departments - Thêm phòng ban mới
router.post('/departments', async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ message: 'Tên phòng ban không được để trống.' });

    const [result] = await db.query('INSERT INTO departments (name, description) VALUES (?, ?)', [name, description || '']);
    return res.status(201).json({ message: 'Tạo phòng ban thành công!', id: result.insertId });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi server khi tạo phòng ban.' });
  }
});

// PUT /api/admin/departments/:id - Cập nhật thông tin phòng ban
router.put('/departments/:id', async (req, res) => {
  try {
    const deptId = req.params.id;
    const { name, description } = req.body;

    await db.query('UPDATE departments SET name = ?, description = ? WHERE id = ?', [name, description || '', deptId]);
    return res.status(200).json({ message: 'Cập nhật phòng ban thành công!' });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi server khi cập nhật phòng ban.' });
  }
});

// DELETE /api/admin/departments/:id - Xóa phòng ban
router.delete('/departments/:id', async (req, res) => {
  try {
    const deptId = req.params.id;
    await db.query('UPDATE users SET department_id = NULL WHERE department_id = ?', [deptId]);
    await db.query('DELETE FROM departments WHERE id = ?', [deptId]);
    return res.status(200).json({ message: 'Xóa phòng ban thành công!' });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi server khi xóa phòng ban.' });
  }
});

export default router;