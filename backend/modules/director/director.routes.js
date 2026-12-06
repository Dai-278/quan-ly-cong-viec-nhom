import express from 'express';
import {
  getProjects,
  createProject,
  createTask,
  getTasks,
  updateTask,
  deleteTask,
  reviewTaskResult,
  getDashboard,
  getEmployees,
  getDepartments,
  getDirectorTaskComments,
  addDirectorTaskComment,
  getDirectorTaskHistory,
} from './director.controller.js';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';

const router = express.Router();

// Yêu cầu đăng nhập & đúng vai trò Giám đốc (NFR-03)
router.use(authenticate, authorize('GiamDoc', 'Giam_Doc', 'Director'));

router.get('/employees', getEmployees);
router.get('/departments', getDepartments);

router.get('/projects', getProjects);
router.post('/projects', createProject);

router.get('/tasks', getTasks);
router.post('/tasks', createTask);
router.put('/tasks/:id', updateTask);
router.delete('/tasks/:id', deleteTask);
router.get('/tasks/:id/history', getDirectorTaskHistory);

router.get('/tasks/:id/comments', getDirectorTaskComments);
router.post('/tasks/:id/comments', addDirectorTaskComment);

router.post('/tasks/review', reviewTaskResult);
router.post('/tasks/:id/review', reviewTaskResult);

router.get('/dashboard', getDashboard);

export default router;