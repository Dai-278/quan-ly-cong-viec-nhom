import apiClient from './apiClient';

/**
 * Lấy danh sách nhân viên cho Dropdown Select Modal
 */
export const getEmployees = async () => {
  return await apiClient.get('/director/employees');
};

/**
 * Lấy dữ liệu thống kê Dashboard
 */
export const getDashboard = async () => {
  return await apiClient.get('/director/dashboard');
};

/**
 * Lấy danh sách tiến độ công việc
 */
export const getProjects = async () => {
  return await apiClient.get('/director/projects');
};

/**
 * Lấy danh sách tất cả công việc
 */
export const getTaskList = async () => {
  return await apiClient.get('/director/projects');
};

/**
 * Tạo dự án mới
 */
export const createProject = async (projectData) => {
  return await apiClient.post('/director/projects', projectData);
};

/**
 * Tạo và phân công công việc mới
 */
export const createTask = async (taskData) => {
  return await apiClient.post('/director/tasks', taskData);
};

/**
 * Duyệt hoặc yêu cầu làm lại kết quả công việc
 */
export const reviewTaskResult = async (reviewData) => {
  const taskId = reviewData.task_id || reviewData.taskId;
  return await apiClient.post(`/director/tasks/${taskId}/review`, reviewData);
};

/**
 * Lấy danh sách bình luận của công việc
 */
export const getTaskComments = async (taskId) => {
  return await apiClient.get(`/director/tasks/${taskId}/comments`);
};

/**
 * Giám đốc gửi bình luận cho nhân viên
 */
export const addTaskComment = async (taskId, content) => {
  return await apiClient.post(`/director/tasks/${taskId}/comments`, { content });
};