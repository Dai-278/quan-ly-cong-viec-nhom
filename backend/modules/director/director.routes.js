import express from 'express';
import {
  getProjects,
  createProject,
  createTask,
  getTasks,         // Bổ sung controller lấy danh sách công việc
  updateTask,       // Bổ sung controller chỉnh sửa công việc
  deleteTask,       // Bổ sung controller xóa công việc
  reviewTaskResult,
  getDashboard,
  getEmployees
} from './director.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';

const router = express.Router();

// Tất cả các route Director đều yêu cầu xác thực Token JWT
router.use(authenticate);

// 1. Route lấy danh sách Nhân viên cho Dropdown Select
router.get('/employees', getEmployees);

// 2. Quản lý danh sách tiến độ
router.get('/projects', getProjects);
router.post('/projects', createProject);

// 3. Tạo, Xem, Sửa & Xóa công việc
router.get('/tasks', getTasks);             // Bổ sung GET /tasks
router.post('/tasks', createTask);
router.put('/tasks/:id', updateTask);        // Bổ sung PUT /tasks/:id (Cập nhật công việc)
router.delete('/tasks/:id', deleteTask);     // Bổ sung DELETE /tasks/:id (Xóa công việc)

// 4. Kiểm tra & Duyệt kết quả công việc
router.post('/tasks/review', reviewTaskResult);
router.post('/tasks/:id/review', reviewTaskResult);

// 5. Xem Dashboard & Báo cáo Realtime
router.get('/dashboard', getDashboard);

// ⚠️ XUẤT DEFAULT ROUTER ĐỂ SERVER.JS IMPORT ĐƯỢC
export default router;