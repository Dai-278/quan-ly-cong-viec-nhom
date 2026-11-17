import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';

export default function ProtectedRoute({ allowedRoles }) {
  // Lấy thông tin user / token từ localStorage
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  // 1. Chưa đăng nhập hoặc thiếu thông tin user -> Chuyển về trang Login
  if (!token || !user?.role) {
    return <Navigate to="/login" replace />;
  }

  // 2. Chuyển role của user và danh sách allowedRoles về dạng chữ thường (toLowerCase)
  const userRole = String(user.role).toLowerCase().trim();
  
  if (allowedRoles && allowedRoles.length > 0) {
    const normalizedAllowedRoles = allowedRoles.map((r) => String(r).toLowerCase().trim());

    // 3. Nếu role hiện tại không nằm trong danh sách cho phép -> Chuyển về Login
    if (!normalizedAllowedRoles.includes(userRole)) {
      return <Navigate to="/login" replace />;
    }
  }

  // 4. Đủ điều kiện -> Cho phép truy cập
  return <Outlet />;
}