import express from 'express';
import {
  getMyTasks,
  getTaskDetail,
  updateTaskProgress,
  submitTaskResult,
  getTaskComments,
  addTaskComment,
  getMyNotifications,
  markNotificationRead,
  getEmployeeTaskHistory,
} from './employee.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';

const router = express.Router();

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

// Bình luận dùng chung cho Giám đốc và Nhân viên
router.get('/tasks/:id/comments', authenticate, getTaskComments);
router.post('/tasks/:id/comments', authenticate, addTaskComment);

// Các route nghiệp vụ của Nhân viên
router.use(authenticate, requireEmployeeRole);

router.get('/tasks', getMyTasks);
router.get('/tasks/:id', getTaskDetail);
router.get('/tasks/:id/history', getEmployeeTaskHistory);
router.patch('/tasks/:id/progress', updateTaskProgress);
router.post('/tasks/:id/submit', submitTaskResult);

router.get('/notifications', getMyNotifications);
router.patch('/notifications/:id/read', markNotificationRead);

export default router;