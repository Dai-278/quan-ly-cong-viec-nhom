import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';

export default function ProtectedRoute({ allowedRoles }) {
  // Lấy thông tin user / token từ localStorage hoặc AuthContext
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  // Chưa đăng nhập -> Chuyển về trang Login
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // Nếu có yêu cầu quyền cụ thể (ví dụ: 'admin') mà user không có -> Chuyển hướng
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  // Đủ điều kiện -> Cho phép truy cập vào trang con (Outlet)
  return <Outlet />;
}