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

  // States Modal Xem Nhân Viên Theo Phòng Ban
  const [showDeptEmpModal, setShowDeptEmpModal] = useState(false);
  const [selectedDeptForEmps, setSelectedDeptForEmps] = useState(null);
  const [deptEmployeesList, setDeptEmployeesList] = useState([]);
  const [loadingDeptEmps, setLoadingDeptEmps] = useState(false);

  // States Form Thêm / Sửa Người Dùng
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showUserPassword, setShowUserPassword] = useState(false);
  const [userForm, setUserForm] = useState({
    username: '',
    email: '',
    password: '',
    full_name: '',
    role: 'NhanVien',
    department_id: ''
  });

  // States Form Thêm / Sửa Phòng Ban
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState({ name: '', description: '' });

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

  const isEmployeeRole = (role) => {
    const normalized = (role || '').toString().trim().toLowerCase();
    return normalized === 'nhanvien' || normalized === 'nhan_vien' || normalized === 'employee';
  };

  const isUserLocked = (status) => {
    return status === 0 || status === '0' || status === 'LOCKED' || status === 'INACTIVE';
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
        setError('403: Bạn không có quyền truy cập trang Admin.');
        return;
      }

      const usersData = await resUsers.json();
      const deptsData = await resDepts.json();

      const userList = Array.isArray(usersData) ? usersData : (usersData.data || []);
      const deptList = Array.isArray(deptsData) ? deptsData : (deptsData.data || []);

      setUsers(userList);
      setDepartments(deptList);

      const activeCount = userList.filter(u => !isUserLocked(u.status)).length;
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

  // Click Thẻ Phòng Ban -> Hiện Modal Nhân Viên thuộc Phòng Ban
  const handleOpenDeptEmployeesModal = async (dept) => {
    if (!dept) return;

    setSelectedDeptForEmps(dept);
    setShowDeptEmpModal(true);
    setLoadingDeptEmps(true);

    const param = dept.id ? dept.id : encodeURIComponent(dept.name);

    try {
      const res = await fetch(`http://localhost:5000/api/admin/departments/${param}/employees`, {
        headers: getAuthHeader()
      });
      const result = await res.json();

      const list = Array.isArray(result) ? result : (result.data || []);
      setDeptEmployeesList(list);
    } catch (err) {
      console.error('Lỗi khi lấy nhân viên phòng ban:', err);
      setDeptEmployeesList([]);
    } finally {
      setLoadingDeptEmps(false);
    }
  };

  const handleOpenCreateUser = () => {
    setEditingUser(null);
    setShowUserPassword(false);
    setUserForm({
      username: '',
      email: '',
      password: '',
      full_name: '',
      role: 'NhanVien',
      department_id: ''
    });
    setShowUserModal(true);
  };

  const handleOpenEditUser = (user) => {
    setEditingUser(user);
    setShowUserPassword(false);
    setUserForm({
      username: user.username || '',
      email: user.email || '',
      password: '',
      full_name: user.full_name || '',
      role: user.role || 'NhanVien',
      department_id: user.department_id || ''
    });
    setShowUserModal(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const isEdit = !!editingUser;

    if (userForm.password && userForm.password.trim().length > 0 && userForm.password.trim().length < 6) {
      alert('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }

    const url = isEdit
      ? `http://localhost:5000/api/admin/users/${editingUser.id}`
      : 'http://localhost:5000/api/admin/users';
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const payload = {
        ...userForm,
        password: userForm.password ? userForm.password.trim() : '',
        department_id: isEmployeeRole(userForm.role) ? (userForm.department_id || null) : null
      };

      const res = await fetch(url, {
        method,
        headers: getAuthHeader(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        alert(
          isEdit
            ? payload.password
              ? 'Cập nhật thông tin và đặt lại mật khẩu thành công!'
              : 'Cập nhật tài khoản thành công!'
            : 'Tạo người dùng thành công!'
        );
        setShowUserModal(false);
        fetchData();
      } else {
        alert(data.message || 'Thao tác thất bại.');
      }
    } catch (err) {
      alert('Không thể kết nối đến máy chủ.');
    }
  };

  const handleOpenCreateDept = () => {
    setEditingDept(null);
    setDeptForm({ name: '', description: '' });
    setShowDeptModal(true);
  };

  const handleOpenEditDept = (dept) => {
    setEditingDept(dept);
    setDeptForm({ name: dept.name, description: dept.description || '' });
    setShowDeptModal(true);
  };

  const handleSaveDept = async (e) => {
    e.preventDefault();
    const isEdit = !!editingDept;
    const url = isEdit
      ? `http://localhost:5000/api/admin/departments/${editingDept.id}`
      : 'http://localhost:5000/api/admin/departments';
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: getAuthHeader(),
        body: JSON.stringify(deptForm)
      });
      const data = await res.json();

      if (res.ok) {
        alert(isEdit ? 'Cập nhật phòng ban thành công!' : 'Tạo phòng ban thành công!');
        setShowDeptModal(false);
        fetchData();
      } else {
        alert(data.message || 'Thao tác thất bại.');
      }
    } catch (err) {
      alert('Không thể kết nối đến máy chủ.');
    }
  };

  const handleDeleteDept = async (deptId, deptName) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa phòng ban "${deptName}" không?`)) {
      return;
    }

    try {
      const res = await fetch(`http://localhost:5000/api/admin/departments/${deptId}`, {
        method: 'DELETE',
        headers: getAuthHeader()
      });

      if (res.ok) {
        alert('Xóa phòng ban thành công!');
        fetchData();
      } else {
        const data = await res.json();
        alert(data.message || 'Xóa phòng ban thất bại.');
      }
    } catch (err) {
      alert('Lỗi kết nối khi xóa phòng ban.');
    }
  };

  // Mục 2.7.1: Có xác nhận trước khi khóa / mở khóa tài khoản
  const handleToggleLockUser = async (userObj) => {
    const isCurrentlyLocked = isUserLocked(userObj.status);
    const actionText = isCurrentlyLocked ? 'mở khóa' : 'khóa';
    const displayName = userObj.full_name || userObj.username || `#${userObj.id}`;

    if (!window.confirm(`Bạn có chắc chắn muốn ${actionText} tài khoản "${displayName}" không?`)) {
      return;
    }

    const newStatus = isCurrentlyLocked ? 1 : 0;

    try {
      const res = await fetch(`http://localhost:5000/api/admin/users/${userObj.id}/status`, {
        method: 'PATCH',
        headers: getAuthHeader(),
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        setUsers(prev => prev.map(u => u.id === userObj.id ? { ...u, status: newStatus } : u));
        fetchData();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.message || 'Thao tác thất bại.');
      }
    } catch (err) {
      alert('Lỗi kết nối máy chủ.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: '#64748b' }}>
        <p>Đang tải dữ liệu Quản trị viên...</p>
      </div>
    );
  }

  return (
    <div className="layout-wrapper">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h2>ADMIN PANEL</h2>
          <p>Hệ Thống Quản Lý Nhóm</p>
        </div>

        <nav className="sidebar-menu">
          <button
            className={`menu-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            📊 Tổng Quan Hệ Thống
          </button>

          <button
            className={`menu-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            👥 Quản Lý Người Dùng <span className="menu-badge">{users.length}</span>
          </button>

          <button
            className={`menu-item ${activeTab === 'departments' ? 'active' : ''}`}
            onClick={() => setActiveTab('departments')}
          >
            🏢 Quản Lý Phòng Ban ({departments.length})
          </button>
        </nav>

        <div className="sidebar-footer">
          <button className="btn-logout" onClick={handleLogout}>
            🚪 Đăng Xuất
          </button>
        </div>
      </aside>

      <main className="main-content">
        {error && <div className="alert-error">{error}</div>}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="tab-pane">
            <div className="task-page-header page-header-center">
              <div className="header-text-box">
                <h1 className="page-main-title">Tổng Quan Hệ Thống</h1>
                <p className="page-sub-title">Thống kê dữ liệu tài khoản và phòng ban toàn hệ thống.</p>
              </div>
            </div>

            <div className="stats-cards-grid">
              <div className="stat-card-v2">
                <div className="stat-card-info">
                  <span className="stat-card-label">Tổng Người Dùng</span>
                  <div className="stat-card-value text-blue">{stats.totalUsers}</div>
                  <span className="stat-card-sub text-muted">📁 Tài khoản hệ thống</span>
                </div>
                <div className="stat-card-icon icon-blue">👥</div>
              </div>

              <div className="stat-card-v2">
                <div className="stat-card-info">
                  <span className="stat-card-label">Tài Khoản Hoạt Động</span>
                  <div className="stat-card-value text-green">{stats.activeUsers}</div>
                  <span className="stat-card-sub text-green">✓ Đang hoạt động</span>
                </div>
                <div className="stat-card-icon icon-green">⚡</div>
              </div>

              <div className="stat-card-v2 card-border-red">
                <div className="stat-card-info">
                  <span className="stat-card-label text-red">Tài Khoản Bị Khóa</span>
                  <div className="stat-card-value text-red">{stats.lockedUsers}</div>
                  <span className="stat-card-sub text-red">🔒 Tạm khóa</span>
                </div>
                <div className="stat-card-icon icon-red">🚫</div>
              </div>

              <div className="stat-card-v2">
                <div className="stat-card-info">
                  <span className="stat-card-label">Tổng Phòng Ban</span>
                  <div className="stat-card-value">{stats.totalDepts}</div>
                  <span className="stat-card-sub text-muted">🏢 Đơn vị tổ chức</span>
                </div>
                <div className="stat-card-icon icon-lightblue">🏛️</div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: USERS */}
        {activeTab === 'users' && (
          <div className="tab-pane">
            <div className="task-page-header page-header-center position-relative-header">
              <div className="header-text-box">
                <h1 className="page-main-title">Danh Sách Người Dùng</h1>
                <p className="page-sub-title">Quản lý, phân quyền và khóa/mở khóa tài khoản thành viên.</p>
              </div>

              <button className="btn-create-modal btn-modal-absolute" onClick={handleOpenCreateUser}>
                <span>+</span> Thêm Người Dùng
              </button>
            </div>

            <div className="task-table-wrapper">
              <table className="custom-task-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>HỌ VÀ TÊN</th>
                    <th>EMAIL / USERNAME</th>
                    <th>VAI TRÒ</th>
                    <th>PHÒNG BAN</th>
                    <th>TRẠNG THÁI</th>
                    <th className="text-right">THAO TÁC</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>
                        Chưa có người dùng nào trong cơ sở dữ liệu.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const locked = isUserLocked(u.status);
                      const isStaff = isEmployeeRole(u.role);
                      return (
                        <tr key={u.id}>
                          <td>#{u.id}</td>
                          <td><strong>{u.full_name || u.username}</strong></td>
                          <td>{u.email || u.username}</td>
                          <td>
                            <span className="badge-status badge-in-progress">
                              {u.role}
                            </span>
                          </td>
                          <td>
                            {isStaff ? (
                              <strong>{u.department_name || 'Chưa xếp'}</strong>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>-</span>
                            )}
                          </td>
                          <td>
                            <span className={`badge-status ${locked ? 'badge-overdue' : 'badge-completed'}`}>
                              {locked ? '🔒 Đã khóa' : '✓ Hoạt động'}
                            </span>
                          </td>
                          <td className="text-right">
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                              <button
                                className="btn-modal-cancel"
                                style={{ padding: '6px 12px', fontSize: '12.5px' }}
                                onClick={() => handleOpenEditUser(u)}
                              >
                                ✏️ Sửa
                              </button>

                              <button
                                className={locked ? 'btn-approve-custom' : 'btn-reject-custom'}
                                style={{ padding: '6px 12px', fontSize: '12.5px' }}
                                onClick={() => handleToggleLockUser(u)}
                              >
                                {locked ? 'Mở khóa' : 'Khóa TK'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: DEPARTMENTS */}
        {activeTab === 'departments' && (
          <div className="tab-pane">
            <div className="task-page-header page-header-center position-relative-header">
              <div className="header-text-box">
                <h1 className="page-main-title">Danh Sách Phòng Ban</h1>
                <p className="page-sub-title">Quản lý sơ đồ phòng ban và các đơn vị trực thuộc.</p>
              </div>

              <button className="btn-create-modal btn-modal-absolute" onClick={handleOpenCreateDept}>
                <span>+</span> Thêm Phòng Ban
              </button>
            </div>

            <div className="projects-grid">
              {departments.length === 0 ? (
                <div className="content-card" style={{ gridColumn: '1 / -1', textAlign: 'center' }}>
                  <p style={{ color: '#64748b' }}>Chưa có phòng ban nào được khởi tạo.</p>
                </div>
              ) : (
                departments.map((dept) => (
                  <div
                    key={dept.id}
                    className="project-card"
                    onClick={() => handleOpenDeptEmployeesModal(dept)}
                    style={{ cursor: 'pointer' }}
                  >
                    <h3 className="project-card-title">🏢 {dept.name}</h3>
                    <p className="project-card-desc">{dept.description || 'Chưa có mô tả chi tiết.'}</p>

                    <div
                      className="project-card-footer"
                      style={{ marginTop: '16px', justifyContent: 'flex-end', gap: '8px' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="btn-modal-cancel"
                        style={{ padding: '6px 12px', fontSize: '12.5px' }}
                        onClick={() => handleOpenEditDept(dept)}
                      >
                        ✏️ Sửa
                      </button>
                      <button
                        className="btn-reject-custom"
                        style={{ padding: '6px 12px', fontSize: '12.5px' }}
                        onClick={() => handleDeleteDept(dept.id, dept.name)}
                      >
                        🗑️ Xóa
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* MODAL POPUP DANH SÁCH NHÂN VIÊN THUỘC PHÒNG BAN */}
      {showDeptEmpModal && selectedDeptForEmps && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ width: '680px' }}>
            <div className="modal-header">
              <div className="modal-header-title">
                <span className="modal-icon-plus">👥</span>
                <h2>Danh Sách Nhân Viên - {selectedDeptForEmps.name}</h2>
              </div>
              <button className="modal-close-btn" onClick={() => setShowDeptEmpModal(false)}>✕</button>
            </div>

            <div className="modal-detail-scroll-body" style={{ padding: '20px' }}>
              {loadingDeptEmps ? (
                <div style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                  ⏳ Đang tải danh sách nhân sự...
                </div>
              ) : deptEmployeesList.length > 0 ? (
                <table className="custom-task-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left' }}>HỌ VÀ TÊN</th>
                      <th style={{ textAlign: 'left' }}>TÀI KHOẢN</th>
                      <th style={{ textAlign: 'left' }}>EMAIL</th>
                      <th style={{ textAlign: 'center' }}>VAI TRÒ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deptEmployeesList.map((emp) => (
                      <tr key={emp.id}>
                        <td style={{ fontWeight: '700', color: '#0f172a' }}>
                          👤 {emp.full_name}
                        </td>
                        <td style={{ color: '#475569', fontSize: '13px' }}>{emp.username}</td>
                        <td style={{ color: '#475569', fontSize: '13px' }}>{emp.email || 'Chưa có email'}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span className="badge-status badge-in-progress" style={{ fontSize: '11px', padding: '2px 8px' }}>
                            {emp.role}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                  📂 Chưa có nhân viên nào thuộc phòng ban <strong>{selectedDeptForEmps.name}</strong>.
                </div>
              )}

              <div className="modal-footer-actions" style={{ marginTop: '20px' }}>
                <button type="button" className="btn-modal-cancel" onClick={() => setShowDeptEmpModal(false)}>
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA PHÒNG BAN */}
      {showDeptModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <div className="modal-header-title">
                <span className="modal-icon-plus">{editingDept ? '✏️' : '➕'}</span>
                <h2>{editingDept ? 'Sửa Thông Tin Phòng Ban' : 'Tạo Phòng Ban Mới'}</h2>
              </div>
              <button className="modal-close-btn" onClick={() => setShowDeptModal(false)}>✕</button>
            </div>

            <form onSubmit={handleSaveDept} className="modal-body-form">
              <div className="form-field-group">
                <label>Tên Phòng Ban *</label>
                <input
                  type="text"
                  className="modal-text-input"
                  required
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                />
              </div>

              <div className="form-field-group">
                <label>Mô tả</label>
                <textarea
                  className="modal-text-input"
                  rows="3"
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                />
              </div>

              <div className="modal-footer-actions">
                <button type="button" className="btn-modal-cancel" onClick={() => setShowDeptModal(false)}>Hủy</button>
                <button type="submit" className="btn-modal-submit">
                  {editingDept ? 'Cập Nhật' : 'Tạo Phòng Ban'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA USER */}
      {showUserModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <div className="modal-header-title">
                <span className="modal-icon-plus">{editingUser ? '✏️' : '➕'}</span>
                <h2>{editingUser ? 'Sửa Thông Tin Người Dùng' : 'Thêm Tài Khoản Mới'}</h2>
              </div>
              <button className="modal-close-btn" onClick={() => setShowUserModal(false)}>✕</button>
            </div>

            <form onSubmit={handleSaveUser} className="modal-body-form">
              <div className="form-field-group">
                <label>Họ và Tên *</label>
                <input
                  type="text"
                  className="modal-text-input"
                  required
                  value={userForm.full_name}
                  onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                />
              </div>

              <div className="form-field-group">
                <label>Tên đăng nhập / Email *</label>
                <input
                  type="text"
                  className="modal-text-input"
                  required
                  value={userForm.username}
                  onChange={(e) => setUserForm({ ...userForm, username: e.target.value, email: e.target.value })}
                />
              </div>

              <div className="form-field-group">
                <label>
                  {editingUser
                    ? 'Đặt lại mật khẩu mới (Để trống nếu giữ nguyên mật khẩu cũ)'
                    : 'Mật khẩu *'}
                </label>
                <div className="password-input-wrapper">
                  <input
                    type={showUserPassword ? 'text' : 'password'}
                    className="modal-text-input"
                    placeholder={
                      editingUser
                        ? 'Nhập mật khẩu mới (tối thiểu 6 ký tự)...'
                        : 'Nhập mật khẩu...'
                    }
                    required={!editingUser}
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  />
                  <button
                    type="button"
                    className="toggle-password-btn"
                    onClick={() => setShowUserPassword(!showUserPassword)}
                    tabIndex="-1"
                  >
                    {showUserPassword ? 'Ẩn' : 'Hiện'}
                  </button>
                </div>
              </div>

              <div className="form-field-group">
                <label>Vai Trò (RBAC) *</label>
                <select
                  className="modal-select-input"
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value, department_id: '' })}
                >
                  <option value="NhanVien">Nhân viên</option>
                  <option value="GiamDoc">Giám đốc</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              {isEmployeeRole(userForm.role) && (
                <div className="form-field-group">
                  <label>Phòng Ban *</label>
                  <select
                    className="modal-select-input"
                    value={userForm.department_id}
                    onChange={(e) => setUserForm({ ...userForm, department_id: e.target.value })}
                    required
                  >
                    <option value="">-- Chọn phòng ban --</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="modal-footer-actions">
                <button type="button" className="btn-modal-cancel" onClick={() => setShowUserModal(false)}>Hủy</button>
                <button type="submit" className="btn-modal-submit">
                  {editingUser ? 'Cập Nhật' : 'Lưu Tài Khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}