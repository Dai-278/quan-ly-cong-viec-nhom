import jwt from 'jsonwebtoken';
import db from '../config/db.js';

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Yêu cầu truy cập bị từ chối. Vui lòng đăng nhập.',
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'Secret_Key_Demo'
    );

    const userId = decoded.id || decoded.userId || decoded.user_id;
    if (userId) {
      const [rows] = await db.query(
        `SELECT id, username, full_name, role, status, department_id
         FROM users
         WHERE id = ?
         LIMIT 1`,
        [userId]
      );

      if (rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: 'Tài khoản không tồn tại.',
        });
      }

      const currentUser = rows[0];
      // Mục 2.2.7: Tài khoản bị khóa thì từ chối cả các request tiếp theo
      if (currentUser.status === 0 || currentUser.status === '0') {
        return res.status(403).json({
          success: false,
          message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Admin.',
        });
      }

      req.user = {
        ...decoded,
        id: currentUser.id,
        username: currentUser.username,
        full_name: currentUser.full_name,
        role: currentUser.role,
        department_id: currentUser.department_id,
      };
    } else {
      req.user = decoded;
    }

    next();
  } catch (error) {
    console.error('Lỗi Verify JWT:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Token không hợp lệ hoặc đã hết hạn.',
    });
  }
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    const userRole = (req.user?.role || '').toLowerCase();
    const allowed = roles.map((r) => r.toLowerCase());
    if (!req.user || !allowed.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền thực hiện thao tác này.',
      });
    }
    next();
  };
};