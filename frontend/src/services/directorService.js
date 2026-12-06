
import axios from 'axios';

const API_URL = 'http://localhost:5000/api/director';

// Lấy JWT Token từ localStorage và tạo Header Authorization
const getAuthHeaders = () => {
  const token = localStorage.getItem('token');

  if (!token || token === 'null' || token === 'undefined') {
    console.error('⚠️ Chưa tìm thấy JWT Token trong localStorage!');
    return { headers: {} };
  }

  return {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };
};

/**
 * Lấy danh sách nhân viên cho Dropdown Select Modal
 */
export const getEmployees = async () => {
  return await axios.get(
    `${API_URL}/employees`,
    getAuthHeaders()
  );
};

/**
 * Lấy dữ liệu thống kê Dashboard
 */
export const getDashboard = async () => {
  return await axios.get(
    `${API_URL}/dashboard`,
    getAuthHeaders()
  );
};

/**
 * Lấy danh sách tiến độ công việc
 */
export const getProjects = async () => {
  return await axios.get(
    `${API_URL}/projects`,
    getAuthHeaders()
  );
};

/**
 * Lấy danh sách tất cả công việc
 */
export const getTaskList = async () => {
  return await axios.get(
    `${API_URL}/projects`,
    getAuthHeaders()
  );
};

/**
 * Tạo dự án mới
 */
export const createProject = async (projectData) => {
  return await axios.post(
    `${API_URL}/projects`,
    projectData,
    getAuthHeaders()
  );
};

/**
 * Tạo và phân công công việc mới
 */
export const createTask = async (taskData) => {
  return await axios.post(
    `${API_URL}/tasks`,
    taskData,
    getAuthHeaders()
  );
};

/**
 * Duyệt hoặc yêu cầu làm lại kết quả công việc
 */
export const reviewTaskResult = async (reviewData) => {
  const taskId = reviewData.task_id || reviewData.taskId;

  return await axios.post(
    `${API_URL}/tasks/${taskId}/review`,
    reviewData,
    getAuthHeaders()
  );
};

/**
 * Lấy danh sách bình luận của công việc
 */
export const getTaskComments = async (taskId) => {
  return await axios.get(
    `${API_URL}/tasks/${taskId}/comments`,
    getAuthHeaders()
  );
};

/**
 * Giám đốc gửi bình luận cho nhân viên
 */
export const addTaskComment = async (taskId, content) => {
  return await axios.post(
    `${API_URL}/tasks/${taskId}/comments`,
    { content },
    getAuthHeaders()
  );
};
