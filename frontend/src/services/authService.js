import apiClient from './apiClient';

export const authService = {
  // Hợp đồng API: POST /auth/login (Section 11.3 SRS)
  login: async (credentials) => {
    const response = await apiClient.post('/auth/login', credentials);
    return response.data;
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
};