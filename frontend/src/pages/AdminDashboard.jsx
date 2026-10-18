import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');

  // States Dữ liệu
  const [stats, setStats] = useState({ totalUsers: 0, totalDepts: 0, activeUsers: 0, lockedUsers: 0 });
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // States Form Thêm Người Dùng
  const [showUserModal, setShowUserModal] = useState(false);
  const [newUser, setNewUser] = useState({
    username: '',
    email: '',
    password: '',
    full_name: '',
    role: 'NhanVien',
    department_id: ''
  });

  // States Form Thêm Phòng Ban
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [newDept, setNewDept] = useState({ name: '', description: '' });

  // Lấy dữ liệu khi load trang
  useEffect(() => {
    fetchData();
  }, []);

  const getAuthHeader = () => {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
  };

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const [resUsers, resDepts] = await Promise.all([
        fetch('http://localhost:5000/api/admin/users', { headers: getAuthHeader() }),
        fetch('http://localhost:5000/api/admin/departments', { headers: getAuthHeader() })
      ]);

      if (resUsers.status === 403 || resDepts.status === 403) {
        setError('403: Bạn không có quyền truy cập trang Admin (FR-14).');
        return;
      }

      const usersData = await resUsers.json();
      const deptsData = await resDepts.json();

      const userList = Array.isArray(usersData) ? usersData : (usersData.data || []);
      const deptList = Array.isArray(deptsData) ? deptsData : (deptsData.data || []);

      setUsers(userList);
      setDepartments(deptList);

      // Tính toán số liệu (Hỗ trợ cả status dạng số 1/0 và dạng chữ)
      const activeCount = userList.filter(u => u.status === 1 || u.status === '1' || u.status === 'ACTIVE').length;
      const lockedCount = userList.length - activeCount;

      setStats({
        totalUsers: userList.length,
        totalDepts: deptList.length,
        activeUsers: activeCount,
        lockedUsers: lockedCount
      });
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu Admin:', err);
      setError('Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại backend.');
    } finally {
      setLoading(false);
    }
  };

  // Khóa / Mở khóa Tài khoản (BR-10 & FR-03)
  const handleToggleLockUser = async (userId, currentStatus) => {
    // Nếu status là 0 hoặc 'LOCKED' -> đổi sang 1, ngược lại đổi sang 0
    const isCurrentlyLocked = currentStatus === 0 || currentStatus === '0' || currentStatus === 'LOCKED';
    const newStatus = isCurrentlyLocked ? 1 : 0;

    try {
      const res = await fetch(`http://localhost:5000/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        headers: getAuthHeader(),
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        // Cập nhật giao diện ngay lập tức
        setUsers(prev => prev.map(u => u.id === userId ? { ...u, status: newStatus } : u));
        fetchData(); // Load lại stats
      } else {
        alert('Thao tác thất bại. Vui lòng thử lại.');
      }
    } catch (err) {
      alert('Lỗi kết nối máy chủ.');
    }
  };

  // Tạo người dùng mới (FR-03)
  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:5000/api/admin/users', {
        method: 'POST',
        headers: getAuthHeader(),
        body: JSON.stringify(newUser)
      });
      const data = await res.json();

      if (res.ok) {
        alert('Tạo người dùng thành công!');
        setShowUserModal(false);
        setNewUser({ username: '', email: '', password: '', full_name: '', role: 'NhanVien', department_id: '' });
        
        // Gọi lại API để load lại danh sách mới nhất
        await fetchData();
      } else {
        alert(data.message || 'Lỗi khi tạo người dùng.');
      }
    } catch (err) {
      alert('Không thể kết nối đến máy chủ.');
    }
  };

  // Tạo phòng ban mới
  const handleCreateDept = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:5000/api/admin/departments', {
        method: 'POST',
        headers: getAuthHeader(),
        body: JSON.stringify(newDept)
      });
      const data = await res.json();

      if (res.ok) {
        alert('Tạo phòng ban thành công!');
        setShowDeptModal(false);
        setNewDept({ name: '', description: '' });
        await fetchData();
      } else {
        alert(data.message || 'Lỗi khi tạo phòng ban.');
      }
    } catch (err) {
      alert('Không thể tạo phòng ban.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  // Helper kiểm tra xem user có bị khóa không
  const isUserLocked = (status) => {
    return status === 0 || status === '0' || status === 'LOCKED' || status === 'INACTIVE';
  };

  if (loading) {
    return (
      <div className="loading-container">
        <p>Đang tải dữ liệu Quản trị viên...</p>
      </div>
    );
  }

  return (
    <div className="admin-container">
      {/* Sidebar Navigation */}
      <aside className="admin-sidebar">
        <div className="brand-title">
          <h2>ADMIN PANEL</h2>
          <span className="brand-subtitle">Hệ Thống Quản Lý Nhóm</span>
        </div>

        <nav className="sidebar-nav">
          <button 
            className={`nav-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            📊 Tổng Quan Hệ Thống
          </button>
          <button 
            className={`nav-btn ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            👥 Quản Lý Người Dùng ({users.length})
          </button>
          <button 
            className={`nav-btn ${activeTab === 'departments' ? 'active' : ''}`}
            onClick={() => setActiveTab('departments')}
          >
            🏢 Quản Lý Phòng Ban ({departments.length})
          </button>
        </nav>

        <div className="logout-wrapper">
          <button className="btn-logout" onClick={handleLogout}>
            🚪 Đăng Xuất
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="admin-main">
        {error && <div className="error-alert">{error}</div>}

        {/* TAB 1: TỔNG QUAN HỆ THỐNG */}
        {activeTab === 'overview' && (
          <div>
            <h1 className="page-title">Tổng Quan Hệ Thống (Dashboard)</h1>
            <div className="grid-stats">
              <div className="stat-card">
                <h3>Tổng Người Dùng</h3>
                <p className="stat-number">{stats.totalUsers}</p>
              </div>
              <div className="stat-card">
                <h3>Tài Khoản Hoạt Động</h3>
                <p className="stat-number active">{stats.activeUsers}</p>
              </div>
              <div className="stat-card">
                <h3>Tài Khoản Bị Khóa</h3>
                <p className="stat-number locked">{stats.lockedUsers}</p>
              </div>
              <div className="stat-card">
                <h3>Tổng Phòng Ban</h3>
                <p className="stat-number dept">{stats.totalDepts}</p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: QUẢN LÝ NGƯỜI DÙNG */}
        {activeTab === 'users' && (
          <div>
            <div className="header-flex">
              <h1 className="page-title">Danh Sách Người Dùng</h1>
              <button className="btn-primary" onClick={() => setShowUserModal(true)}>
                + Thêm Người Dùng
              </button>
            </div>

            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Họ và Tên</th>
                  <th>Email / Username</th>
                  <th>Vai Trò</th>
                  <th>Trạng Thái</th>
                  <th>Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '20px' }}>
                      Chưa có người dùng nào trong cơ sở dữ liệu.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const locked = isUserLocked(u.status);
                    return (
                      <tr key={u.id}>
                        <td>#{u.id}</td>
                        <td><strong>{u.full_name || u.username}</strong></td>
                        <td>{u.email || u.username}</td>
                        <td>
                          <span className={`role-badge ${u.role ? u.role.toLowerCase() : ''}`}>
                            {u.role}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${locked ? 'badge-locked' : 'badge-active'}`}>
                            {locked ? '🔒 Đã khóa' : '✅ Hoạt động'}
                          </span>
                        </td>
                        <td>
                          <button 
                            className={locked ? 'btn-unlock' : 'btn-lock'}
                            onClick={() => handleToggleLockUser(u.id, u.status)}
                          >
                            {locked ? 'Mở khóa' : 'Khóa TK'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: QUẢN LÝ PHÒNG BAN */}
        {activeTab === 'departments' && (
          <div>
            <div className="header-flex">
              <h1 className="page-title">Danh Sách Phòng Ban</h1>
              <button className="btn-primary" onClick={() => setShowDeptModal(true)}>
                + Thêm Phòng Ban
              </button>
            </div>

            <div className="grid-dept">
              {departments.length === 0 ? (
                <p>Chưa có phòng ban nào được khởi tạo.</p>
              ) : (
                departments.map((dept) => (
                  <div key={dept.id} className="card-dept">
                    <h3>🏢 {dept.name}</h3>
                    <p>{dept.description || 'Chưa có mô tả'}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* MODAL THÊM NGƯỜI DÙNG */}
      {showUserModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>Thêm Tài Khoản Mới</h2>
            <form onSubmit={handleCreateUser}>
              <div className="form-group">
                <label>Họ và Tên:</label>
                <input 
                  type="text" 
                  required 
                  value={newUser.full_name}
                  onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Tên đăng nhập / Email:</label>
                <input 
                  type="text" 
                  required 
                  value={newUser.username}
                  onChange={(e) => setNewUser({ ...newUser, username: e.target.value, email: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Mật khẩu:</label>
                <input 
                  type="password" 
                  required 
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Vai Trò (RBAC):</label>
                <select 
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                >
                  <option value="NhanVien">Nhân viên</option>
                  <option value="GiamDoc">Giám đốc</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setShowUserModal(false)}>Hủy</button>
                <button type="submit" className="btn-primary">Lưu Tài Khoản</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM PHÒNG BAN */}
      {showDeptModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>Tạo Phòng Ban Mới</h2>
            <form onSubmit={handleCreateDept}>
              <div className="form-group">
                <label>Tên Phòng Ban:</label>
                <input 
                  type="text" 
                  required 
                  value={newDept.name}
                  onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Mô tả:</label>
                <textarea 
                  style={{ height: '80px' }}
                  value={newDept.description}
                  onChange={(e) => setNewDept({ ...newDept, description: e.target.value })}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setShowDeptModal(false)}>Hủy</button>
                <button type="submit" className="btn-primary">Tạo Phòng Ban</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}