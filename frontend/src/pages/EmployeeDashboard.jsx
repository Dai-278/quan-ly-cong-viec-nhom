import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const API_BASE_URL = `${rawApiUrl.replace(/\/+$/, '')}/api`;

const getStatusLabel = (status) => {
  switch (String(status || '').toUpperCase()) {
    case 'PENDING':
      return 'Chờ thực hiện';
    case 'IN_PROGRESS':
      return 'Đang thực hiện';
    case 'CHO_KIEM_TRA':
    case 'CHO_DUYET':
      return 'Chờ kiểm tra';
    case 'COMPLETED':
    case 'HOAN_THANH':
      return 'Hoàn thành';
    case 'QUA_HAN':
    case 'OVERDUE':
      return 'Quá hạn';
    default:
      return status || 'Đang thực hiện';
  }
};

const EmployeeDashboard = () => {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedTask, setSelectedTask] = useState(null);
  const [progressValue, setProgressValue] = useState(0);
  const [progressNote, setProgressNote] = useState('');
  const [submissionContent, setSubmissionContent] = useState('');
  const [proofLink, setProofLink] = useState('');
  const [proofLabel, setProofLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState({ type: '', text: '' });

  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || { full_name: 'Nhân viên', role: 'nhan_vien' };
    } catch {
      return { full_name: 'Nhân viên', role: 'nhan_vien' };
    }
  }, []);

  const departmentName = useMemo(() => {
    const fromTask = tasks.find((t) => t.department_name)?.department_name;
    return fromTask || user.department_name || 'Phòng ban';
  }, [tasks, user]);

  const authHeaders = useMemo(() => {
    const token = localStorage.getItem('token');
    return { Authorization: `Bearer ${token}` };
  }, []);

  const showToast = (type, text) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage({ type: '', text: '' }), 3500);
  };

  const fetchMyTasks = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get(`${API_BASE_URL}/employee/tasks`, { headers: authHeaders });
      const taskList = Array.isArray(res.data) ? res.data : res.data.tasks || [];
      setTasks(taskList);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
        return;
      }
      setError('Không thể tải danh sách công việc. Vui lòng kiểm tra kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyTasks();
  }, []);

  const getEffectiveStatus = (task) => {
    if (task.status === 'COMPLETED' || task.status === 'HOAN_THANH') return 'COMPLETED';
    if (task.status === 'CHO_KIEM_TRA' || task.status === 'CHO_DUYET') return 'CHO_KIEM_TRA';
    if (task.status === 'QUA_HAN') return 'QUA_HAN';

    if (task.due_date) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const due = new Date(task.due_date);
      due.setHours(0, 0, 0, 0);
      if (due < today) return 'QUA_HAN';
    }

    if (task.status === 'PENDING') return 'PENDING';
    return 'IN_PROGRESS';
  };

  const stats = useMemo(() => {
    let total = tasks.length;
    let pending = 0;
    let inProgress = 0;
    let pendingReview = 0;
    let completed = 0;
    let overdue = 0;

    tasks.forEach((t) => {
      const st = getEffectiveStatus(t);
      if (st === 'COMPLETED') completed++;
      else if (st === 'CHO_KIEM_TRA') pendingReview++;
      else if (st === 'QUA_HAN') overdue++;
      else if (st === 'PENDING') pending++;
      else inProgress++;
    });

    const activeWork = pending + inProgress;
    const completionRate = total > 0 ? ((completed / total) * 100).toFixed(1) : '0.0';
    return { total, pending, inProgress, activeWork, pendingReview, completed, overdue, completionRate };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const effStatus = getEffectiveStatus(task);
      const matchStatus =
        statusFilter === 'ALL' ||
        effStatus === statusFilter ||
        (statusFilter === 'IN_PROGRESS' && effStatus === 'PENDING');
      const keyword = searchQuery.trim().toLowerCase();
      const matchKeyword =
        !keyword ||
        task.title?.toLowerCase().includes(keyword) ||
        task.task_code?.toLowerCase().includes(keyword) ||
        task.department_name?.toLowerCase().includes(keyword);
      return matchStatus && matchKeyword;
    });
  }, [tasks, statusFilter, searchQuery]);

  const loadTaskDetail = async (taskId) => {
    const res = await axios.get(`${API_BASE_URL}/employee/tasks/${taskId}`, { headers: authHeaders });
    const detail = res.data.task || res.data;

    // Nếu API chi tiết chưa có statusHistory, gọi bổ sung endpoint /history
    if (!Array.isArray(detail.statusHistory) || !Array.isArray(detail.progressHistory)) {
      try {
        const histRes = await axios.get(`${API_BASE_URL}/employee/tasks/${taskId}/history`, {
          headers: authHeaders,
        });
        detail.progressHistory = detail.progressHistory || histRes.data?.progressHistory || [];
        detail.statusHistory = detail.statusHistory || histRes.data?.statusHistory || [];
      } catch {
        detail.progressHistory = detail.progressHistory || [];
        detail.statusHistory = detail.statusHistory || [];
      }
    }

    setSelectedTask(detail);
    setProgressValue(detail.progress || 0);
    if (Array.isArray(detail.comments)) {
      setComments(detail.comments);
    } else {
      const cmtRes = await axios.get(`${API_BASE_URL}/employee/tasks/${taskId}/comments`, { headers: authHeaders });
      setComments(cmtRes.data.comments || []);
    }
  };

  const handleOpenTaskModal = async (task) => {
    setSelectedTask(task);
    setProgressValue(task.progress || 0);
    setProgressNote('');
    setSubmissionContent('');
    setProofLink('');
    setProofLabel('');
    setComments([]);
    setNewComment('');

    try {
      await loadTaskDetail(task.id);
    } catch {
      try {
        const cmtRes = await axios.get(`${API_BASE_URL}/employee/tasks/${task.id}/comments`, { headers: authHeaders });
        setComments(cmtRes.data.comments || []);
      } catch {
        // Bỏ qua nếu chưa có
      }
    }
  };

  const handleSendComment = async (e) => {
    e.preventDefault();
    if (!selectedTask || !newComment.trim()) return;

    setSendingComment(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/employee/tasks/${selectedTask.id}/comments`,
        { content: newComment.trim() },
        { headers: authHeaders }
      );
      if (res.data?.comment) {
        setComments((prev) => [...prev, res.data.comment]);
      }
      setNewComment('');
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể gửi bình luận.');
    } finally {
      setSendingComment(false);
    }
  };

  const handleUpdateProgress = async () => {
    if (!selectedTask) return;
    setSubmitting(true);
    try {
      const res = await axios.patch(
        `${API_BASE_URL}/employee/tasks/${selectedTask.id}/progress`,
        {
          progress: Number(progressValue),
          description: progressNote.trim() || undefined,
        },
        { headers: authHeaders }
      );
      showToast('success', `Đã cập nhật tiến độ công việc lên ${progressValue}%!`);
      setProgressNote('');
      await fetchMyTasks();
      try {
        await loadTaskDetail(selectedTask.id);
      } catch {
        setSelectedTask((prev) => ({
          ...prev,
          progress: Number(progressValue),
          status: res.data?.status || (prev.status === 'PENDING' ? 'IN_PROGRESS' : prev.status),
        }));
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Lỗi khi cập nhật tiến độ.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitResult = async (e) => {
    e.preventDefault();
    if (!selectedTask) return;
    if (!submissionContent.trim()) {
      showToast('error', 'Vui lòng nhập nội dung báo cáo kết quả trước khi gửi.');
      return;
    }

    setSubmitting(true);
    try {
      await axios.post(
        `${API_BASE_URL}/employee/tasks/${selectedTask.id}/submit`,
        {
          submission_content: submissionContent.trim(),
          proof_link: proofLink.trim() || null,
          proof_label: proofLabel.trim() || null,
        },
        { headers: authHeaders }
      );
      showToast('success', 'Đã gửi kết quả thành công! Trạng thái chuyển sang Chờ kiểm tra.');
      setSelectedTask(null);
      await fetchMyTasks();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể gửi kết quả công việc.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'Chưa có hạn';
    return new Date(dateStr).toLocaleDateString('vi-VN');
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const renderStatusBadge = (task) => {
    const status = getEffectiveStatus(task);
    switch (status) {
      case 'COMPLETED':
        return <span className="emp-badge badge-completed">✓ Hoàn thành</span>;
      case 'CHO_KIEM_TRA':
        return <span className="emp-badge badge-review">⏳ Chờ kiểm tra</span>;
      case 'QUA_HAN':
        return <span className="emp-badge badge-overdue">⚠️ Quá hạn</span>;
      case 'PENDING':
        return <span className="emp-badge badge-progress">🕒 Chờ thực hiện</span>;
      default:
        return <span className="emp-badge badge-progress">🔄 Đang thực hiện</span>;
    }
  };

  return (
    <div className="emp-layout">
      {toastMessage.text && (
        <div className={`emp-toast ${toastMessage.type === 'error' ? 'toast-error' : 'toast-success'}`}>
          {toastMessage.text}
        </div>
      )}

      {/* SIDEBAR ĐỒNG BỘ GIAO DIỆN GIÁM ĐỐC */}
      <aside className="emp-sidebar">
        <div className="emp-brand">
          <h2>Quản lý công việc</h2>
          <p>Không gian làm việc Nhân viên</p>
        </div>

        <div className="emp-user-box">
          <div className="emp-avatar">{user.full_name?.charAt(0)?.toUpperCase() || 'N'}</div>
          <div className="emp-user-info">
            <strong>{user.full_name}</strong>
            <span>{departmentName}</span>
          </div>
        </div>

        <nav className="emp-nav">
          <button
            className={`emp-nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <span>📊</span> Tổng quan công việc
          </button>

          <button
            className={`emp-nav-item ${activeTab === 'tasks' ? 'active' : ''}`}
            onClick={() => setActiveTab('tasks')}
          >
            <span>📋</span> Công việc của tôi
            <span className="nav-pill">{stats.total}</span>
          </button>
        </nav>

        <div className="emp-sidebar-footer">
          <button className="emp-logout-btn" onClick={handleLogout}>
            🚪 Đăng Xuất
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="emp-main">
        {activeTab === 'overview' && (
          <div className="emp-content-container">
            <header className="emp-page-header">
              <h1>Tổng quan Công việc Phòng ban</h1>
              <p>Theo dõi nhiệm vụ giao cho {departmentName}, tiến độ thực hiện và thời hạn nộp kết quả.</p>
            </header>

            <div className="emp-kpi-grid">
              <div className="emp-kpi-card">
                <div className="kpi-body">
                  <span className="kpi-title">Tổng việc được giao</span>
                  <h2 className="kpi-value">{stats.total}</h2>
                  <span className="kpi-sub">🏢 {departmentName}</span>
                </div>
                <div className="kpi-icon icon-neutral">📋</div>
              </div>

              <div className="emp-kpi-card">
                <div className="kpi-body">
                  <span className="kpi-title">Đang xử lý</span>
                  <h2 className="kpi-value">{stats.activeWork}</h2>
                  <span className="kpi-sub text-amber">⏳ {stats.pendingReview} đang chờ kiểm tra</span>
                </div>
                <div className="kpi-icon icon-blue">⚡</div>
              </div>

              <div className="emp-kpi-card">
                <div className="kpi-body">
                  <span className="kpi-title">Đã hoàn thành</span>
                  <h2 className="kpi-value">{stats.completed}</h2>
                  <span className="kpi-sub text-green">✓ Đạt tỷ lệ {stats.completionRate}%</span>
                </div>
                <div className="kpi-icon icon-green">✓</div>
              </div>

              <div className={`emp-kpi-card ${stats.overdue > 0 ? 'kpi-danger-border' : ''}`}>
                <div className="kpi-body">
                  <span className="kpi-title">Công việc Quá hạn</span>
                  <h2 className="kpi-value text-red">{stats.overdue}</h2>
                  <span className="kpi-sub text-red">⚠️ Cần cập nhật & nộp gấp</span>
                </div>
                <div className="kpi-icon icon-red">⏰</div>
              </div>
            </div>

            <div className="emp-overview-grid">
              <section className="emp-card">
                <div className="card-header">
                  <h3>Tỷ lệ hoàn thành nhiệm vụ</h3>
                  <button
                    type="button"
                    className="realtime-tag"
                    style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                    onClick={fetchMyTasks}
                  >
                    ↻ Làm mới dữ liệu
                  </button>
                </div>

                <div className="progress-stat-list">
                  <div className="progress-stat-item">
                    <div className="stat-label">
                      <span>Hoàn thành ({stats.completed})</span>
                      <strong>{stats.completionRate}%</strong>
                    </div>
                    <div className="stat-bar-bg">
                      <div className="stat-bar-fill fill-green" style={{ width: `${stats.completionRate}%` }} />
                    </div>
                  </div>

                  <div className="progress-stat-item">
                    <div className="stat-label">
                      <span>Đang thực hiện / Chờ thực hiện ({stats.activeWork})</span>
                      <strong>
                        {stats.total > 0 ? ((stats.activeWork / stats.total) * 100).toFixed(1) : '0.0'}%
                      </strong>
                    </div>
                    <div className="stat-bar-bg">
                      <div
                        className="stat-bar-fill fill-blue"
                        style={{ width: `${stats.total > 0 ? (stats.activeWork / stats.total) * 100 : 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="progress-stat-item">
                    <div className="stat-label">
                      <span>Chờ Giám đốc kiểm tra ({stats.pendingReview})</span>
                      <strong>
                        {stats.total > 0 ? ((stats.pendingReview / stats.total) * 100).toFixed(1) : '0.0'}%
                      </strong>
                    </div>
                    <div className="stat-bar-bg">
                      <div
                        className="stat-bar-fill fill-amber"
                        style={{ width: `${stats.total > 0 ? (stats.pendingReview / stats.total) * 100 : 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="progress-stat-item">
                    <div className="stat-label">
                      <span>Quá hạn ({stats.overdue})</span>
                      <strong>
                        {stats.total > 0 ? ((stats.overdue / stats.total) * 100).toFixed(1) : '0.0'}%
                      </strong>
                    </div>
                    <div className="stat-bar-bg">
                      <div
                        className="stat-bar-fill fill-red"
                        style={{ width: `${stats.total > 0 ? (stats.overdue / stats.total) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section className="emp-card">
                <div className="card-header">
                  <h3>⚠️ Nhiệm vụ cần ưu tiên xử lý</h3>
                </div>
                <p className="card-desc">
                  Danh sách các công việc đang thực hiện, bị yêu cầu chỉnh sửa hoặc đã vượt quá Deadline:
                </p>

                <div className="priority-task-list">
                  {tasks
                    .filter((t) => ['QUA_HAN', 'IN_PROGRESS', 'PENDING'].includes(getEffectiveStatus(t)))
                    .slice(0, 4)
                    .map((task) => (
                      <div key={task.id} className="priority-task-row" onClick={() => handleOpenTaskModal(task)}>
                        <div>
                          <span className="task-code-tag">{task.task_code}</span>
                          <h4>{task.title}</h4>
                          <small>
                            {task.department_name ? `${task.department_name} • ` : ''}
                            Hạn chót: {formatDate(task.due_date)}
                          </small>
                        </div>
                        <div className="priority-right">
                          {renderStatusBadge(task)}
                          <span className="action-link">Cập nhật →</span>
                        </div>
                      </div>
                    ))}

                  {tasks.filter((t) => ['QUA_HAN', 'IN_PROGRESS', 'PENDING'].includes(getEffectiveStatus(t))).length === 0 && (
                    <div className="empty-box">🎉 Không có công việc nào bị tồn đọng hoặc quá hạn!</div>
                  )}
                </div>

                <button className="btn-outline-full" onClick={() => setActiveTab('tasks')}>
                  Xem tất cả trong Danh sách công việc →
                </button>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'tasks' && (
          <div className="emp-content-container">
            <header className="emp-page-header">
              <h1>Danh sách Công việc Được giao</h1>
              <p>Cập nhật tiến độ thực hiện và gửi kết quả để Giám đốc nghiệm thu ({departmentName}).</p>
            </header>

            <div className="emp-filter-bar">
              <input
                type="text"
                className="emp-search-input"
                placeholder="🔍 Tìm theo mã công việc (TSK-...), tên nhiệm vụ hoặc phòng ban..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />

              <div className="emp-filter-tabs">
                {[
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'IN_PROGRESS', label: 'Đang thực hiện' },
                  { key: 'CHO_KIEM_TRA', label: 'Chờ kiểm tra' },
                  { key: 'COMPLETED', label: 'Hoàn thành' },
                  { key: 'QUA_HAN', label: 'Quá hạn' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    className={`filter-chip ${statusFilter === tab.key ? 'active' : ''}`}
                    onClick={() => setStatusFilter(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {error && <div className="emp-alert-error">{error}</div>}

            {loading ? (
              <div className="emp-card empty-box">Đang tải danh sách công việc...</div>
            ) : filteredTasks.length === 0 ? (
              <div className="emp-card empty-box">Không tìm thấy công việc nào phù hợp với điều kiện lọc.</div>
            ) : (
              <div className="emp-table-wrapper">
                <table className="emp-table">
                  <thead>
                    <tr>
                      <th>Mã CV</th>
                      <th>Tên công việc</th>
                      <th>Phòng ban</th>
                      <th>Người giao</th>
                      <th>Deadline</th>
                      <th>Tiến độ</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTasks.map((task) => {
                      const effStatus = getEffectiveStatus(task);
                      return (
                        <tr key={task.id}>
                          <td>
                            <span className="task-code-tag">{task.task_code}</span>
                          </td>
                          <td>
                            <div className="task-title-cell">
                              <strong>{task.title}</strong>
                              {task.review_note && effStatus !== 'COMPLETED' && effStatus !== 'CHO_KIEM_TRA' && (
                                <span className="rework-hint">⚠️ Yêu cầu chỉnh sửa: {task.review_note}</span>
                              )}
                            </div>
                          </td>
                          <td>{task.department_name || 'Chưa xếp'}</td>
                          <td>{task.creator_name || 'Giám đốc'}</td>
                          <td>{formatDate(task.due_date)}</td>
                          <td>
                            <div className="table-progress">
                              <div className="mini-bar">
                                <div className="mini-fill" style={{ width: `${task.progress || 0}%` }} />
                              </div>
                              <span>{task.progress || 0}%</span>
                            </div>
                          </td>
                          <td>{renderStatusBadge(task)}</td>
                          <td>
                            <button className="btn-primary-sm" onClick={() => handleOpenTaskModal(task)}>
                              {effStatus === 'COMPLETED' || effStatus === 'CHO_KIEM_TRA'
                                ? 'Xem chi tiết'
                                : 'Cập nhật / Nộp bài'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL CHI TIẾT CÔNG VIỆC, CẬP NHẬT TIẾN ĐỘ, GỬI KẾT QUẢ, LỊCH SỬ & BÌNH LUẬN */}
      {selectedTask && (
        <div className="emp-modal-backdrop" onClick={() => setSelectedTask(null)}>
          <div className="emp-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="task-code-tag">{selectedTask.task_code}</span>
                <h2>{selectedTask.title}</h2>
              </div>
              <button className="modal-close" onClick={() => setSelectedTask(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div className="modal-meta-row">
                <div>
                  <strong>Phòng ban:</strong> {selectedTask.department_name || departmentName} •{' '}
                  <strong>Hạn hoàn thành:</strong> {formatDate(selectedTask.due_date)}
                </div>
                <div>{renderStatusBadge(selectedTask)}</div>
              </div>

              <div className="modal-section">
                <label className="section-label">Mô tả yêu cầu công việc:</label>
                <div className="description-box">{selectedTask.description || 'Không có mô tả chi tiết.'}</div>
              </div>

              {selectedTask.review_note &&
                getEffectiveStatus(selectedTask) !== 'COMPLETED' &&
                getEffectiveStatus(selectedTask) !== 'CHO_KIEM_TRA' && (
                  <div className="rework-alert-box">
                    <strong>📌 Phản hồi từ Giám đốc (Yêu cầu chỉnh sửa):</strong>
                    <p>{selectedTask.review_note}</p>
                  </div>
                )}

              {getEffectiveStatus(selectedTask) !== 'COMPLETED' &&
              getEffectiveStatus(selectedTask) !== 'CHO_KIEM_TRA' ? (
                <>
                  <div className="modal-section">
                    <label className="section-label">
                      Cập nhật tiến độ thực hiện: <strong>{progressValue}%</strong>
                    </label>
                    <div className="slider-row">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={progressValue}
                        onChange={(e) => setProgressValue(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={submitting}
                        onClick={handleUpdateProgress}
                      >
                        Lưu tiến độ
                      </button>
                    </div>
                    <div className="form-group" style={{ marginTop: '8px', marginBottom: 0 }}>
                      <input
                        type="text"
                        placeholder="Ghi chú / mô tả tiến độ cập nhật (tùy chọn)..."
                        value={progressNote}
                        onChange={(e) => setProgressNote(e.target.value)}
                      />
                    </div>
                  </div>

                  <form className="modal-section submit-form-box" onSubmit={handleSubmitResult}>
                    <h3>📤 Gửi kết quả nghiệm thu (Chuyển Chờ kiểm tra)</h3>
                    <div className="form-group">
                      <label>Nội dung báo cáo kết quả *</label>
                      <textarea
                        rows="3"
                        placeholder="Mô tả chi tiết phần công việc đã hoàn thành..."
                        value={submissionContent}
                        onChange={(e) => setSubmissionContent(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Liên kết minh chứng (GitHub / Drive / Demo)</label>
                        <input
                          type="url"
                          placeholder="https://..."
                          value={proofLink}
                          onChange={(e) => setProofLink(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Nhãn hiển thị tệp/link</label>
                        <input
                          type="text"
                          placeholder="VD: Link Pull Request / File báo cáo"
                          value={proofLabel}
                          onChange={(e) => setProofLabel(e.target.value)}
                        />
                      </div>
                    </div>

                    <button type="submit" className="btn-submit-review" disabled={submitting}>
                      {submitting ? 'Đang gửi...' : 'Gửi kết quả cho Giám đốc kiểm tra'}
                    </button>
                  </form>
                </>
              ) : (
                <div className="locked-status-notice">
                  {getEffectiveStatus(selectedTask) === 'CHO_KIEM_TRA'
                    ? '⏳ Kết quả đã được gửi. Công việc đang chờ Giám đốc kiểm tra và nghiệm thu.'
                    : '✅ Công việc này đã được Giám đốc xác nhận Hoàn thành.'}
                </div>
              )}

              {/* LỊCH SỬ CẬP NHẬT TIẾN ĐỘ (TaskProgressHistory) */}
              {selectedTask.progressHistory && selectedTask.progressHistory.length > 0 && (
                <div className="modal-section">
                  <label className="section-label">
                    📈 Lịch sử cập nhật tiến độ ({selectedTask.progressHistory.length}):
                  </label>
                  <div className="comments-box">
                    {selectedTask.progressHistory.map((item) => (
                      <div key={item.id} className="comment-item">
                        <div className="comment-head" style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong style={{ color: '#0369a1' }}>
                            {item.progress}% • {item.user_name || 'Thành viên'}
                          </strong>
                          <span>{formatDateTime(item.created_at)}</span>
                        </div>
                        {item.description && (
                          <p style={{ margin: '3px 0 0', color: '#334155', fontSize: '13px' }}>{item.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* LỊCH SỬ CHUYỂN TRẠNG THÁI (TaskStatusHistory) */}
              {selectedTask.statusHistory && selectedTask.statusHistory.length > 0 && (
                <div className="modal-section">
                  <label className="section-label">
                    🔄 Lịch sử chuyển trạng thái ({selectedTask.statusHistory.length}):
                  </label>
                  <div className="comments-box">
                    {selectedTask.statusHistory.map((st) => (
                      <div key={st.id} className="comment-item">
                        <div className="comment-head" style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong style={{ color: '#0f172a' }}>{st.user_name || `User #${st.changed_by}`}</strong>
                          <span>{formatDateTime(st.changed_at)}</span>
                        </div>
                        <p style={{ margin: '3px 0 0', color: '#334155', fontSize: '13px' }}>
                          {st.old_status ? (
                            <>
                              Chuyển từ <strong>{getStatusLabel(st.old_status)}</strong> sang{' '}
                              <strong style={{ color: '#2563eb' }}>{getStatusLabel(st.new_status)}</strong>
                            </>
                          ) : (
                            <>
                              Khởi tạo trạng thái{' '}
                              <strong style={{ color: '#2563eb' }}>{getStatusLabel(st.new_status)}</strong>
                            </>
                          )}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedTask.submissions && selectedTask.submissions.length > 0 && (
                <div className="modal-section">
                  <label className="section-label">📄 Lịch sử bài đã nộp:</label>
                  <div className="comments-box">
                    {selectedTask.submissions.map((sub) => (
                      <div key={sub.id} className="comment-item">
                        <div className="comment-head">
                          <strong>
                            Báo cáo nộp ngày {formatDate(sub.submitted_at)}
                            {sub.submitter_name ? ` bởi ${sub.submitter_name}` : ''}
                          </strong>
                        </div>
                        <p>{sub.submission_content}</p>
                        {sub.proof_link && (
                          <a href={sub.proof_link} target="_blank" rel="noreferrer" className="action-link">
                            🔗 {sub.proof_label || sub.proof_link}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* KHUNG BÌNH LUẬN / TRAO ĐỔI */}
              <div className="modal-section" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '14px' }}>
                <label className="section-label">💬 Trao đổi & Bình luận công việc ({comments.length}):</label>
                <div className="comments-box" style={{ marginBottom: '10px' }}>
                  {comments.length > 0 ? (
                    comments.map((cmt) => (
                      <div key={cmt.id} className="comment-item">
                        <div className="comment-head" style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong style={{ color: '#0f172a' }}>
                            {cmt.user_name || `User #${cmt.user_id}`}
                            {' '}
                            <span style={{ color: '#64748b', fontSize: '12px' }}>
                              {['GiamDoc', 'Giam_Doc', 'Director'].includes(cmt.user_role)
                                ? '(Giám đốc)'
                                : '(Nhân viên)'}
                            </span>
                          </strong>
                          <span>{formatDateTime(cmt.created_at)}</span>
                        </div>
                        <p style={{ margin: '3px 0 0', color: '#334155', fontSize: '13px' }}>{cmt.content}</p>
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', padding: '10px 0' }}>
                      Chưa có bình luận nào cho công việc này.
                    </div>
                  )}
                </div>

                <form onSubmit={handleSendComment} style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="Nhập nội dung trao đổi với Giám đốc..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    maxLength={2000}
                    required
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      fontSize: '13px',
                    }}
                  />
                  <button
                    type="submit"
                    className="btn-primary-sm"
                    disabled={sendingComment || !newComment.trim()}
                    style={{ padding: '8px 16px' }}
                  >
                    {sendingComment ? 'Đang gửi...' : 'Gửi'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeDashboard;