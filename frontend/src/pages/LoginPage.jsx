import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';

export default function LoginPage() {
  const navigate = useNavigate();
  
  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errorMessage) setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.username || !formData.password) {
      setErrorMessage('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      // 1. Gọi API Login
      const response = await authService.login(formData);
      
      // Chuẩn hóa role về chữ thường (ví dụ 'GIAM_DOC' -> 'giam_doc')
      const rawRole = response.user?.role ? response.user.role.toLowerCase() : '';

      const userObj = {
        ...response.user,
        role: rawRole
      };

      // 2. Lưu token và thông tin user vào localStorage
      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(userObj));

      // 3. Điều hướng linh hoạt theo vai trò (Role-based Navigation)
      if (rawRole === 'giam_doc' || rawRole === 'giamdoc') {
        navigate('/director');
      } else if (rawRole === 'admin') {
        navigate('/admin');
      } else {
        // Trường hợp Nhân viên hoặc vai trò khác
        navigate('/employee');
      }
    } catch (error) {
      if (error.response) {
        const { status, data } = error.response;
        if (status === 401) {
          setErrorMessage(data.message || 'Tên đăng nhập hoặc mật khẩu không chính xác.');
        } else if (status === 403) {
          setErrorMessage(data.message || 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Admin.');
        } else {
          setErrorMessage(data.message || 'Có lỗi xảy ra, vui lòng thử lại sau.');
        }
      } else {
        setErrorMessage('Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h2>Đăng Nhập Hệ Thống</h2>
        <p className="subtitle">Quản lý công việc nhóm</p>

        {errorMessage && <div className="alert-error">{errorMessage}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Tên đăng nhập / Email</label>
            <input
              type="text"
              id="username"
              name="username"
              placeholder="Nhập tên đăng nhập hoặc email..."
              value={formData.username}
              onChange={handleChange}
              disabled={loading}
              autoComplete="username"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Mật khẩu</label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                name="password"
                placeholder="Nhập mật khẩu..."
                value={formData.password}
                onChange={handleChange}
                disabled={loading}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="toggle-password-btn"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex="-1"
              >
                {showPassword ? 'Ẩn' : 'Hiện'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-submit" disabled={loading}>
            {loading ? 'Đang xử lý...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  );
}