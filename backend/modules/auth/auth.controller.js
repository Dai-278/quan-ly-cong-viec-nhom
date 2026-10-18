import express from 'express';
import bcrypt from 'bcryptjs'; // Sử dụng bcryptjs để tránh lỗi native build trên Windows
import jwt from 'jsonwebtoken';
import db from '../../config/db.js'; // Import pool MySQL2 của dự án

const router = express.Router();

/**
 * @route   POST /api/auth/login
 * @desc    Đăng nhập hệ thống & trả về JWT Token
 * @access  Public
 */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // 1. Kiểm tra dữ liệu đầu vào
    if (!username || !password) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ tên đăng nhập và mật khẩu.' });
    }

    // 2. Tìm tài khoản trong CSDL MySQL (theo email hoặc username)
    const [rows] = await db.query(
      'SELECT * FROM users WHERE username = ? OR email = ?',
      [username, username]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
    }

    const user = rows[0];

    // 3. Kiểm tra trạng thái tài khoản (nếu bảng users có cột status)
    if (user.status === 'LOCKED' || user.status === 'INACTIVE') {
      return res.status(403).json({ message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Admin.' });
    }

    // 4. Kiểm tra mật khẩu (hỗ trợ cả mật khẩu hash bcrypt lẫn mật khẩu dạng chuỗi thường để test)
    let isMatch = false;
    if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
      isMatch = await bcrypt.compare(password, user.password);
    } else {
      isMatch = (user.password === password); // So sánh trực tiếp nếu trong DB đang lưu plain text
    }

    if (!isMatch) {
      return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
    }

    // 5. Khởi tạo JWT Token mang thông tin vai trò (RBAC)
    const payload = {
      id: user.id,
      username: user.username,
      role: user.role // 'admin' hoặc 'user'
    };

    const token = jwt.sign(
      payload, 
      process.env.JWT_SECRET || 'Secret_Key_Demo', 
      { expiresIn: '8h' }
    );

    // 6. Trả về kết quả đăng nhập thành công
    return res.status(200).json({
      message: 'Đăng nhập thành công!',
      token: token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Lỗi server khi đăng nhập:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ nội bộ. Vui lòng thử lại sau.' });
  }
});

export default router;