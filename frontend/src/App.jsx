import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import DirectorDashboard from './pages/DirectorDashboard';
import EmployeeDashboard from './pages/EmployeeDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import './App.css';

export default function App() {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    const socket = io(
    import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000'
    );

    const registerUserRoom = () => {
      try {
        const rawUser = localStorage.getItem('user');
        if (rawUser) {
          const user = JSON.parse(rawUser);
          let normalizedRole = user.role;
          const r = (user.role || '').toUpperCase();
          if (r.includes('GIAM') || r === 'DIRECTOR') normalizedRole = 'GiamDoc';
          else if (r.includes('NHAN') || r === 'EMPLOYEE') normalizedRole = 'NhanVien';

          socket.emit('join_room', {
            userId: user.id,
            role: normalizedRole,
          });
        }
      } catch (err) {
        console.error('Lỗi đọc thông tin user socket:', err);
      }
    };

    socket.on('connect', () => {
      registerUserRoom();
    });

    socket.on('notification', (data) => {
      const id = Date.now();
      setNotifications((prev) => [{ id, ...data }, ...prev]);

      setTimeout(() => {
        setNotifications((prev) => prev.filter((item) => item.id !== id));
      }, 7000);
    });

    const interval = setInterval(registerUserRoom, 2000);

    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, []);

  const removeNotification = (id) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <Router>
      {/* Khung hiển thị Popup Thông báo Real-time góc trên bên phải */}
      {notifications.length > 0 && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            maxWidth: '360px',
          }}
        >
          {notifications.map((noti) => (
            <div
              key={noti.id}
              style={{
                backgroundColor: '#1e293b',
                color: '#ffffff',
                padding: '14px 16px',
                borderRadius: '10px',
                boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
                borderLeft:
                  noti.type === 'TASK_REJECTED'
                    ? '5px solid #ef4444'
                    : noti.type === 'TASK_APPROVED'
                    ? '5px solid #22c55e'
                    : '5px solid #3b82f6',
                animation: 'fadeIn 0.3s ease-in-out',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <strong style={{ fontSize: '14px', color: '#f8fafc' }}>🔔 {noti.title}</strong>
                <button
                  onClick={() => removeNotification(noti.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    fontSize: '16px',
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              </div>
              <p style={{ margin: 0, fontSize: '13px', color: '#cbd5e1', lineHeight: '1.4' }}>
                {noti.message}
              </p>
            </div>
          ))}
        </div>
      )}

      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute allowedRoles={['GIAM_DOC', 'giam_doc', 'giamdoc', 'GiamDoc', 'DIRECTOR']} />}>
          <Route path="/director" element={<DirectorDashboard />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'admin', 'Admin']} />}>
          <Route path="/admin" element={<AdminDashboard />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['NHAN_VIEN', 'nhan_vien', 'nhanvien', 'NhanVien', 'EMPLOYEE', 'employee']} />}>
          <Route path="/employee" element={<EmployeeDashboard />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}