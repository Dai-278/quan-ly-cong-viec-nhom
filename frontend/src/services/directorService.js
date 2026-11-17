import axios from 'axios';

const API_URL = 'http://localhost:5000/api/director';

// Hàm lấy JWT Token từ localStorage và tạo Header Authorization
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
  return await axios.get(`${API_URL}/employees`, getAuthHeaders());
};

/**
 * Lấy dữ liệu thống kê Dashboard (Tổng công việc, Đang làm, Quá hạn, Chờ duyệt,...)
 */
export const getDashboard = async () => {
  return await axios.get(`${API_URL}/dashboard`, getAuthHeaders());
};

/**
 * Lấy danh sách tiến độ công việc (Hiển thị ở Tab Tiến độ Công việc)
 */
export const getProjects = async () => {
  return await axios.get(`${API_URL}/projects`, getAuthHeaders());
};

/**
 * Lấy bảng danh sách tất cả công việc (Hiển thị ở Tab Danh sách Công việc)
 */
export const getTaskList = async () => {
  return await axios.get(`${API_URL}/projects`, getAuthHeaders());
};

/**
 * Tạo công việc mới
 */
export const createProject = async (projectData) => {
  return await axios.post(`${API_URL}/projects`, projectData, getAuthHeaders());
};

/**
 * Khởi tạo và phân công công việc mới cho nhân viên
 */
export const createTask = async (taskData) => {
  return await axios.post(`${API_URL}/tasks`, taskData, getAuthHeaders());
};

/**
 * Duyệt hoặc Yêu cầu làm lại kết quả công việc từ Review Card
 */
export const reviewTaskResult = async (reviewData) => {
  const taskId = reviewData.task_id || reviewData.taskId;
  return await axios.post(`${API_URL}/tasks/${taskId}/review`, reviewData, getAuthHeaders());
};