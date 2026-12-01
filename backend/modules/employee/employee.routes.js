import express from 'express';
import {
  getMyTasks,
  getTaskDetail,
  updateTaskProgress,
  submitTaskResult,
  getTaskComments,
  addTaskComment,
} from './employee.controller.js';
import * as authMiddleware from '../../middlewares/auth.middleware.js';

const router = express.Router();

// Tự động lấy hàm xác thực token bất kể tên export trong auth.middleware.js là gì
const authenticate =
  authMiddleware.default ||
  authMiddleware.verifyToken ||
  authMiddleware.authenticateToken ||
  authMiddleware.authenticate ||
  authMiddleware.protect ||
  Object.values(authMiddleware).find((fn) => typeof fn === 'function');

// Middleware kiểm tra đúng vai trò Nhân viên (FR-02, FR-14)
const requireEmployeeRole = (req, res, next) => {
  const role = (req.user?.role || '').toUpperCase();
  const allowedRoles = ['NHAN_VIEN', 'NHANVIEN', 'EMPLOYEE'];

  if (!allowedRoles.includes(role)) {
    return res.status(403).json({
      message: 'Truy cập bị từ chối. Chức năng này chỉ dành cho Nhân viên.',
    });
  }
  next();
};

// 1. Route bình luận dùng chung cho cả Giám đốc và Nhân viên (chỉ cần đăng nhập hợp lệ)
router.get('/tasks/:id/comments', authenticate, getTaskComments);
router.post('/tasks/:id/comments', authenticate, addTaskComment);

// 2. Các route nghiệp vụ riêng của Nhân viên
router.use(authenticate, requireEmployeeRole);

router.get('/tasks', getMyTasks);
router.get('/tasks/:id', getTaskDetail);
router.patch('/tasks/:id/progress', updateTaskProgress);
router.post('/tasks/:id/submit', submitTaskResult);

export default router;