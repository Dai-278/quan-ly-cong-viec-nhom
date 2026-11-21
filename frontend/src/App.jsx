import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import DirectorDashboard from './pages/DirectorDashboard';
import EmployeeDashboard from './pages/EmployeeDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import './App.css';

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Route công khai */}
        <Route path="/" element={<LoginPage />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Route dành riêng cho GIÁM ĐỐC */}
        <Route element={<ProtectedRoute allowedRoles={['GIAM_DOC', 'giam_doc', 'giamdoc', 'GiamDoc', 'DIRECTOR']} />}>
          <Route path="/director" element={<DirectorDashboard />} />
        </Route>

        {/* Route dành riêng cho ADMIN */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'admin', 'Admin']} />}>
          <Route path="/admin" element={<AdminDashboard />} />
        </Route>

        {/* Route dành riêng cho NHÂN VIÊN */}
        <Route element={<ProtectedRoute allowedRoles={['NHAN_VIEN', 'nhan_vien', 'nhanvien', 'NhanVien', 'EMPLOYEE', 'employee']} />}>
          <Route path="/employee" element={<EmployeeDashboard />} />
        </Route>

        {/* Chuyển hướng các trang không tồn tại về /login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}