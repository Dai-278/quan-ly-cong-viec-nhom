import React, { useState, useEffect } from 'react';
import { formatVietnamDateTime } from '../utils/dateUtils';
import { useNavigate } from 'react-router-dom';
import {
  getDashboard,
  getProjects,
  getTaskList,
  createTask,
  reviewTaskResult,
  getTaskComments,
  addTaskComment
} from '../services/directorService';

const API_BASE_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

const notifyLocal = (type, title, message) => {
  window.dispatchEvent(
    new CustomEvent('local-notification', {
      detail: { type, title, message }
    })
  );
};

const computeRealStatus = (task) => {
  const statusUpper = String(task.status || '').toUpperCase();

  if (statusUpper === 'COMPLETED' || statusUpper === 'HOAN_THANH') {
    return 'COMPLETED';
  }

  if (statusUpper === 'CHO_KIEM_TRA' || statusUpper === 'CHO_DUYET') {
    return 'CHO_KIEM_TRA';
  }

  const dueDate = task.due_date || task.deadline;

  if (dueDate && new Date(dueDate) < new Date().setHours(0, 0, 0, 0)) {
    return 'QUA_HAN';
  }

  return statusUpper || 'IN_PROGRESS';
};

const renderStatusBadge = (status) => {
  switch (status) {
    case 'PENDING':
      return <span className="badge-status badge-in-progress">🕒 Chờ thực hiện</span>;

    case 'IN_PROGRESS':
      return <span className="badge-status badge-in-progress">🔄 Đang thực hiện</span>;

    case 'CHO_KIEM_TRA':
      return (
        <span
          className="badge-status badge-pending-review"
          style={{
            backgroundColor: '#fffbeebc',
            color: '#b45309',
            border: '1px solid #fde68a'
          }}
        >
          ⏳ Chờ kiểm tra
        </span>
      );

    case 'COMPLETED':
      return <span className="badge-status badge-completed">✓ Hoàn thành</span>;

    case 'QUA_HAN':
    case 'OVERDUE':
      return <span className="badge-status badge-overdue">⚠️ Quá hạn</span>;

    default:
      return <span className="badge-status badge-in-progress">🔄 Đang thực hiện</span>;
  }
};

const getStatusText = (status) => {
  switch (String(status || '').toUpperCase()) {
    case 'PENDING': return 'Chờ thực hiện';
    case 'IN_PROGRESS': return 'Đang thực hiện';
    case 'CHO_KIEM_TRA':
    case 'CHO_DUYET': return 'Chờ kiểm tra';
    case 'COMPLETED':
    case 'HOAN_THANH': return 'Hoàn thành';
    case 'QUA_HAN':
    case 'OVERDUE': return 'Quá hạn';
    default: return status || 'Đang thực hiện';
  }
};

export default function DirectorDashboard() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedTaskDetail, setSelectedTaskDetail] = useState(null);

  const [taskComments, setTaskComments] = useState([]);
  const [directorComment, setDirectorComment] = useState('');
  const [sendingDirectorComment, setSendingDirectorComment] = useState(false);

  // State lưu lịch sử tiến độ & lịch sử trạng thái công việc
  const [taskProgressHistory, setTaskProgressHistory] = useState([]);
  const [taskStatusHistory, setTaskStatusHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Chỉ lấy danh sách phòng ban, không lấy danh sách nhân viên để giao việc.
  const [departments, setDepartments] = useState([]);

  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    department_id: '',
    due_date: ''
  });

  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    department_id: '',
    due_date: ''
  });

  const [reviewedTasks, setReviewedTasks] = useState({});

  const [stats, setStats] = useState({
    totalTasks: 0,
    inProgress: 0,
    pendingReview: 0,
    completed: 0,
    overdueTasks: [],
    pendingReviewTasks: []
  });

  const [projectsList, setProjectsList] = useState([]);
  const [taskList, setTaskList] = useState([]);

  const getAuthHeader = () => {
    const token = localStorage.getItem('token');

    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
  };

  // Lấy danh sách phòng ban.
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/director/departments`,
          { headers: getAuthHeader() }
        );

        if (!response.ok) {
          throw new Error('Không thể lấy danh sách phòng ban');
        }

        const result = await response.json();

        const deptList = Array.isArray(result)
          ? result
          : Array.isArray(result.data)
            ? result.data
            : [];

        setDepartments(deptList);

        if (deptList.length > 0) {
          setCreateForm(prev => ({
            ...prev,
            department_id: String(deptList[0].id)
          }));
        }
      } catch (error) {
        console.error('Lỗi lấy danh sách phòng ban:', error);
      }
    };

    fetchDepartments();
  }, []);

  // Tải dữ liệu theo tab.
  const loadDataByTab = async () => {
    setLoading(true);

    try {
      if (activeTab === 'overview') {
        const res = await getDashboard();
        const data = res.data?.data || res.data || res;

        setStats({
          totalTasks: Number(data.totalTasks) || 0,
          inProgress: Number(data.inProgress) || 0,
          pendingReview: Number(data.pendingReview) || 0,
          completed: Number(data.completed) || 0,
          overdueTasks: Array.isArray(data.overdueTasks)
            ? data.overdueTasks
            : [],
          pendingReviewTasks: Array.isArray(data.pendingReviewTasks)
            ? data.pendingReviewTasks
            : []
        });
      }

      if (activeTab === 'projects') {
        const res = await getProjects();
        const data = res.data?.data || res.data || res;

        setProjectsList(Array.isArray(data) ? data : []);
      }

      if (activeTab === 'task-list') {
        const res = await getTaskList();
        const data = res.data?.data || res.data || res;

        setTaskList(Array.isArray(data) ? data : []);
      }

      if (activeTab === 'review-task') {
        const res = await getDashboard();
        const data = res.data?.data || res.data || res;

        setStats(prev => ({
          ...prev,
          pendingReview: Number(data.pendingReview) || 0,
          pendingReviewTasks: Array.isArray(data.pendingReviewTasks)
            ? data.pendingReviewTasks
            : []
        }));
      }
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu từ Backend:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDataByTab();
  }, [activeTab]);

  useEffect(() => {
    const handleSocketRefresh = () => {
      loadDataByTab();
    };

    window.addEventListener('socket-refresh', handleSocketRefresh);

    return () => {
      window.removeEventListener('socket-refresh', handleSocketRefresh);
    };
  });

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  // Tạo công việc và giao cho phòng ban.
  const handleModalSubmit = async (e) => {
    e.preventDefault();

    if (!createForm.department_id) {
      notifyLocal(
        'TASK_REJECTED',
        'Chưa chọn phòng ban',
        'Vui lòng chọn phòng ban phụ trách công việc.'
      );
      return;
    }

    try {
      const payload = {
        title: createForm.title.trim(),
        description: createForm.description.trim(),
        department_id: Number(createForm.department_id),
        due_date: createForm.due_date
      };

      await createTask(payload);

      const department = departments.find(
        dept => Number(dept.id) === Number(createForm.department_id)
      );

      notifyLocal(
        'TASK_APPROVED',
        'Giao việc thành công!',
        `Đã giao công việc "${createForm.title}" cho phòng ban ${department?.name || ''}.`
      );

      setIsModalOpen(false);

      setCreateForm({
        title: '',
        description: '',
        department_id: departments.length
          ? String(departments[0].id)
          : '',
        due_date: ''
      });

      await loadDataByTab();
    } catch (err) {
      console.error('Lỗi tạo công việc:', err);

      notifyLocal(
        'TASK_REJECTED',
        'Lỗi giao việc',
        err.response?.data?.message ||
          'Không thể tạo công việc lúc này. Vui lòng thử lại.'
      );
    }
  };

  // Mở form sửa công việc.
  const handleOpenEditModal = (task) => {
    setEditingTask(task);

    const rawDate = task.due_date || task.deadline;

    const formattedDate = rawDate
      ? new Date(rawDate).toISOString().split('T')[0]
      : '';

    setEditForm({
      title: task.title || '',
      description: task.description || '',
      department_id: String(task.department_id || ''),
      due_date: formattedDate
    });

    setIsEditModalOpen(true);
  };

  // Cập nhật công việc theo phòng ban.
  const handleEditModalSubmit = async (e) => {
    e.preventDefault();

    if (!editForm.department_id) {
      notifyLocal(
        'TASK_REJECTED',
        'Chưa chọn phòng ban',
        'Vui lòng chọn phòng ban phụ trách.'
      );
      return;
    }

    try {
      const payload = {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        department_id: Number(editForm.department_id),
        due_date: editForm.due_date
      };

      const res = await fetch(
        `${API_BASE_URL}/director/tasks/${editingTask.id}`,
        {
          method: 'PUT',
          headers: getAuthHeader(),
          body: JSON.stringify(payload)
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Không thể cập nhật công việc');
      }

      notifyLocal(
        'TASK_APPROVED',
        'Cập nhật thành công',
        `Đã cập nhật công việc "${editForm.title}".`
      );

      setIsEditModalOpen(false);
      setEditingTask(null);

      await loadDataByTab();
    } catch (err) {
      console.error('Lỗi cập nhật:', err);

      notifyLocal(
        'TASK_REJECTED',
        'Cập nhật thất bại',
        err.message || 'Vui lòng kiểm tra lại thông tin.'
      );
    }
  };

  // Xóa công việc.
  const handleDeleteTask = async (taskId, taskTitle) => {
    if (!window.confirm(
      `Bạn có chắc chắn muốn xóa công việc "${taskTitle}" không?`
    )) {
      return;
    }

    try {
      const res = await fetch(
        `${API_BASE_URL}/director/tasks/${taskId}`,
        {
          method: 'DELETE',
          headers: getAuthHeader()
        }
      );

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Không thể xóa công việc');
      }

      notifyLocal(
        'TASK_APPROVED',
        'Đã xóa công việc',
        `Công việc "${taskTitle}" đã được xóa khỏi hệ thống.`
      );

      await loadDataByTab();
    } catch (err) {
      notifyLocal(
        'TASK_REJECTED',
        'Lỗi xóa công việc',
        err.message || 'Không thể kết nối máy chủ khi xóa.'
      );
    }
  };

  // Mở chi tiết công việc, tải bình luận & lịch sử tiến độ / trạng thái.
  const handleOpenDetailModal = async (task) => {
    setSelectedTaskDetail(task);
    setTaskComments([]);
    setDirectorComment('');
    setTaskProgressHistory([]);
    setTaskStatusHistory([]);
    setLoadingHistory(true);
    setIsDetailModalOpen(true);

    try {
      const [cmtRes, historyRes] = await Promise.all([
        getTaskComments(task.id).catch(() => ({ data: { comments: [] } })),
        fetch(`${API_BASE_URL}/director/tasks/${task.id}/history`, {
          headers: getAuthHeader()
        })
          .then((r) => (r.ok ? r.json() : { progressHistory: [], statusHistory: [] }))
          .catch(() => ({ progressHistory: [], statusHistory: [] }))
      ]);

      setTaskComments(cmtRes.data?.comments || []);
      setTaskProgressHistory(historyRes.progressHistory || []);
      setTaskStatusHistory(historyRes.statusHistory || []);
    } catch (error) {
      console.error('Lỗi tải chi tiết công việc:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Giám đốc gửi bình luận.
  const handleSendDirectorComment = async (e) => {
    e.preventDefault();

    if (!selectedTaskDetail || !directorComment.trim()) {
      return;
    }

    setSendingDirectorComment(true);

    try {
      const res = await addTaskComment(
        selectedTaskDetail.id,
        directorComment.trim()
      );

      if (res.data?.comment) {
        setTaskComments(prev => [
          ...prev,
          res.data.comment
        ]);

        setDirectorComment('');
      }
    } catch (error) {
      notifyLocal(
        'TASK_REJECTED',
        'Lỗi gửi bình luận',
        error.response?.data?.message || 'Không thể gửi bình luận.'
      );
    } finally {
      setSendingDirectorComment(false);
    }
  };

  // Giám đốc duyệt kết quả công việc.
  const handleReviewCard = async (taskItem, status) => {
    const targetId = taskItem.rawId || taskItem.id;
    const isApproved = status === 'COMPLETED';
    const displayTaskId = taskItem.id || `TSK-${targetId}`;
    const taskKey = taskItem.id || targetId;

    try {
      await reviewTaskResult({
        task_id: targetId,
        status,
        approved: isApproved,
        note: isApproved
          ? 'Xác nhận Đạt & Hoàn thành'
          : 'Chưa đạt - Yêu cầu sửa'
      });

      notifyLocal(
        isApproved ? 'TASK_APPROVED' : 'TASK_REJECTED',
        isApproved
          ? 'Đã duyệt Đạt & Hoàn thành'
          : 'Đã gửi yêu cầu chỉnh sửa',
        isApproved
          ? `Nghiệm thu thành công nhiệm vụ [${displayTaskId}].`
          : `Đã trả lại nhiệm vụ [${displayTaskId}] để nhân viên chỉnh sửa.`
      );

      setReviewedTasks(prev => ({
        ...prev,
        [taskKey]: {
          isApproved,
          displayId: displayTaskId
        }
      }));

      await loadDataByTab();
    } catch (err) {
      console.error('Lỗi duyệt kết quả:', err);

      notifyLocal(
        'TASK_REJECTED',
        'Lỗi duyệt bài',
        'Không thể gửi kết quả duyệt lúc này.'
      );
    }
  };

  const total = stats.totalTasks > 0 ? stats.totalTasks : 1;

  const completedPercent = (
    (stats.completed / total) * 100
  ).toFixed(1);

  const inProgressPercent = (
    (stats.inProgress / total) * 100
  ).toFixed(1);

  const pendingPercent = (
    (stats.pendingReview / total) * 100
  ).toFixed(1);

  const overduePercent = (
    ((stats.overdueTasks?.length || 0) / total) * 100
  ).toFixed(1);

  // Lọc công việc theo tên, phòng ban và trạng thái.
  const filteredTasks = Array.isArray(taskList)
    ? taskList
        .filter(task =>
          task.title?.toLowerCase().includes(searchTerm.toLowerCase())
        )
        .filter(task => {
          const realStatus = computeRealStatus(task);

          if (statusFilter === 'ALL') return true;

          return realStatus === statusFilter;
        })
        .filter(task => {
          if (deptFilter === 'ALL') return true;

          return String(task.department_id) === String(deptFilter);
        })
    : [];

  return (
    <div className="layout-wrapper">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h2>Quản lý công việc</h2>
          <p>Đồ án tốt nghiệp CNTT</p>
        </div>

        <nav className="sidebar-menu">
          <button
            className={`menu-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            📊 Dashboard & Báo cáo
          </button>

          <button
            className={`menu-item ${activeTab === 'projects' ? 'active' : ''}`}
            onClick={() => setActiveTab('projects')}
          >
            📈 Tiến độ Công việc
          </button>

          <button
            className={`menu-item ${activeTab === 'task-list' ? 'active' : ''}`}
            onClick={() => setActiveTab('task-list')}
          >
            ≡ Danh sách Công việc
          </button>

          <button
            className={`menu-item ${activeTab === 'review-task' ? 'active' : ''}`}
            onClick={() => setActiveTab('review-task')}
          >
            ☑ Kiểm tra Kết quả
            <span className="menu-badge">{stats.pendingReview}</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <button className="btn-logout" onClick={handleLogout}>
            🚪 Đăng Xuất
          </button>
        </div>
      </aside>

      <main className="main-content">

        {/* TIẾN ĐỘ CÔNG VIỆC */}
        {activeTab === 'projects' && (
          <div className="tab-pane">
            <div className="task-page-header page-header-center">
              <div className="header-text-box">
                <h1 className="page-main-title">Tiến độ Công việc</h1>
                <p className="page-sub-title">
                  Theo dõi tiến độ tổng thể các công việc đang triển khai.
                </p>
              </div>
            </div>

            <div className="projects-grid">
              {projectsList.length > 0 ? (
                projectsList.map(prj => {
                  const currentStatus = computeRealStatus(prj);
                  const isOverdue = currentStatus === 'QUA_HAN';

                  return (
                    <div key={prj.id} className="project-card">
                      <div className="project-card-top">
                        {renderStatusBadge(currentStatus)}
                        <span className="project-id-badge">
                          {prj.id_code || `TSK-${prj.id}`}
                        </span>
                      </div>

                      <h3 className="project-card-title">{prj.title}</h3>

                      <p className="project-card-desc">
                        {prj.description || 'Chưa có mô tả chi tiết'}
                      </p>

                      <div className="project-meta-grid">
                        <div>
                          <span className="meta-title">Phòng ban phụ trách:</span>
                          <div className="meta-value">
                            🏢 {prj.department_name || 'Chưa xếp phòng ban'}
                          </div>
                        </div>

                        <div>
                          <span className="meta-title">Hạn chót:</span>
                          <div className={`meta-value ${isOverdue ? 'text-overdue-highlight' : ''}`}>
                            {prj.due_date
                              ? new Date(prj.due_date).toLocaleDateString('vi-VN')
                              : 'Chưa có'}
                          </div>
                        </div>
                      </div>

                      <div className="project-progress-box">
                        <div className="progress-text-row">
                          <span>Tiến độ thực hiện</span>
                          <span className="progress-percent-text">
                            {prj.progress || 0}%
                          </span>
                        </div>

                        <div className="project-progress-track">
                          <div
                            className={`project-progress-fill ${isOverdue ? 'fill-red-bright' : ''}`}
                            style={{ width: `${prj.progress || 0}%` }}
                          />
                        </div>
                      </div>

                      <div className="project-card-footer">
                        <span className="task-count-text">
                          Trạng thái: <strong>{getStatusText(currentStatus)}</strong>
                        </span>

                        <button
                          className="btn-view-detail"
                          onClick={() => handleOpenDetailModal(prj)}
                        >
                          Xem chi tiết →
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="empty-box">Chưa có công việc nào trong CSDL.</div>
              )}
            </div>
          </div>
        )}

        {/* DANH SÁCH CÔNG VIỆC */}
        {activeTab === 'task-list' && (
          <div className="tab-pane">
            <div className="task-page-header page-header-center position-relative-header">
              <div className="header-text-box">
                <h1 className="page-main-title">Danh sách Công việc</h1>
                <p className="page-sub-title">
                  Quản lý, giao công việc cho phòng ban và theo dõi hạn chót.
                </p>
              </div>

              <button
                className="btn-create-modal btn-modal-absolute"
                onClick={() => setIsModalOpen(true)}
              >
                + Tạo & Giao Công việc
              </button>
            </div>

            <div className="task-filter-bar">
              <div className="search-input-box">
                <span className="search-icon">🔍</span>

                <input
                  type="text"
                  placeholder="Tìm tên công việc..."
                  className="input-search"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>

              <select
                className="select-status-filter"
                value={deptFilter}
                onChange={e => setDeptFilter(e.target.value)}
              >
                <option value="ALL">Tất cả phòng ban</option>

                {departments.map(dept => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>

              <select
                className="select-status-filter"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="PENDING">Chờ thực hiện</option>
                <option value="IN_PROGRESS">Đang thực hiện</option>
                <option value="CHO_KIEM_TRA">Chờ kiểm tra</option>
                <option value="COMPLETED">Hoàn thành</option>
                <option value="QUA_HAN">Quá hạn</option>
              </select>
            </div>

            <div className="task-table-wrapper">
              <table className="custom-task-table">
                <thead>
                  <tr>
                    <th>MÃ & TIÊU ĐỀ</th>
                    <th>PHÒNG BAN PHỤ TRÁCH</th>
                    <th>HẠN CHÓT (DEADLINE)</th>
                    <th>TIẾN ĐỘ</th>
                    <th>TRẠNG THÁI</th>
                    <th className="text-right">THAO TÁC</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTasks.length > 0 ? (
                    filteredTasks.map(task => {
                      const currentStatus = computeRealStatus(task);
                      const isOverdue = currentStatus === 'QUA_HAN';

                      let overdueDays = 0;

                      if (isOverdue && (task.due_date || task.deadline)) {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);

                        const due = new Date(task.due_date || task.deadline);
                        due.setHours(0, 0, 0, 0);

                        overdueDays = Math.round(
                          (today - due) / (1000 * 60 * 60 * 24)
                        );
                      }

                      return (
                        <tr key={task.id}>
                          <td>
                            <div className="cell-title">{task.title}</div>

                            <div className="cell-sub-info">
                              <span className="code-text">
                                {task.task_code || task.id_code || `TSK-${task.id}`}
                              </span>
                            </div>
                          </td>

                          <td>
                            <div className="user-assignee-box">
                              <div className="user-avatar-circle bg-blue-600">
                                🏢
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span className="user-name">
                                  {task.department_name || 'Chưa xếp phòng ban'}
                                </span>

                                <small
                                  style={{
                                    fontSize: '11px',
                                    color: '#64748b',
                                    fontWeight: '500',
                                    marginTop: '2px'
                                  }}
                                >
                                  Các nhân viên thuộc phòng ban phối hợp thực hiện
                                </small>
                              </div>
                            </div>
                          </td>

                          <td>
                            <div className={`deadline-text ${isOverdue ? 'text-overdue-highlight' : ''}`}>
                              {task.due_date
                                ? new Date(task.due_date).toLocaleDateString('vi-VN')
                                : task.deadline
                                  ? new Date(task.deadline).toLocaleDateString('vi-VN')
                                  : 'Chưa có'}
                            </div>

                            {isOverdue && (
                              <div className="overdue-sub-days">
                                Quá hạn {overdueDays > 0 ? overdueDays : 1} ngày
                              </div>
                            )}
                          </td>

                          <td>
                            <div className="progress-cell-wrapper">
                              <span className="progress-num">
                                {task.progress || 0}%
                              </span>

                              <div className="progress-bar-track-thin">
                                <div
                                  className={`progress-bar-fill-thin ${isOverdue ? 'fill-red-bright' : 'fill-orange-bright'}`}
                                  style={{ width: `${task.progress || 0}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          <td>{renderStatusBadge(currentStatus)}</td>

                          <td className="text-right">
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'flex-end',
                                gap: '8px',
                                alignItems: 'center'
                              }}
                            >
                              {currentStatus === 'CHO_KIEM_TRA' && (
                                <button
                                  className="btn-action-review-highlight"
                                  onClick={() => setActiveTab('review-task')}
                                >
                                  Duyệt ngay
                                </button>
                              )}

                              <button
                                className="btn-action-detail"
                                onClick={() => handleOpenDetailModal(task)}
                              >
                                Chi tiết
                              </button>

                              <button
                                className="btn-modal-cancel"
                                style={{ padding: '5px 10px', fontSize: '12px' }}
                                onClick={() => handleOpenEditModal(task)}
                              >
                                ✏️ Sửa
                              </button>

                              <button
                                className="btn-reject-custom"
                                style={{ padding: '5px 10px', fontSize: '12px' }}
                                onClick={() => handleDeleteTask(task.id, task.title)}
                              >
                                🗑️ Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '20px' }}>
                        Không có công việc nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* DASHBOARD */}
        {activeTab === 'overview' && (
          <div className="tab-pane">
            <div className="task-page-header page-header-center">
              <div className="header-text-box">
                <h1 className="page-main-title">Dashboard & Báo cáo</h1>
                <p className="page-sub-title">
                  Tổng quan chỉ số và thống kê hiệu suất công việc realtime.
                </p>
              </div>
            </div>

            <div className="stats-cards-grid">
              <div className="stat-card-v2">
                <div className="stat-card-info">
                  <span className="stat-card-label">Tổng công việc</span>
                  <div className="stat-card-value">{stats.totalTasks}</div>
                  <span className="stat-card-sub text-muted">📁 CSDL trực tuyến</span>
                </div>
                <div className="stat-card-icon icon-blue">📋</div>
              </div>

              <div className="stat-card-v2">
                <div className="stat-card-info">
                  <span className="stat-card-label">Đang thực hiện</span>
                  <div className="stat-card-value text-blue">{stats.inProgress}</div>
                  <span className="stat-card-sub text-muted">
                    ⏳ {stats.pendingReview} đang chờ duyệt
                  </span>
                </div>
                <div className="stat-card-icon icon-lightblue">⚡</div>
              </div>

              <div className="stat-card-v2">
                <div className="stat-card-info">
                  <span className="stat-card-label">Hoàn thành</span>
                  <div className="stat-card-value text-green">{stats.completed}</div>
                  <span className="stat-card-sub text-green">
                    ✓ Đạt tỷ lệ {completedPercent}%
                  </span>
                </div>
                <div className="stat-card-icon icon-green">✓</div>
              </div>

              <div className="stat-card-v2 card-border-red">
                <div className="stat-card-info">
                  <span className="stat-card-label text-red">Công việc Quá hạn</span>
                  <div className="stat-card-value text-red">
                    {stats.overdueTasks?.length || 0}
                  </div>
                  <span className="stat-card-sub text-red">⚠️ Cần xử lý gấp</span>
                </div>
                <div className="stat-card-icon icon-red">⏰</div>
              </div>
            </div>

            <div className="dashboard-content-grid">
              <div className="content-card">
                <div className="card-header-flex">
                  <h3>Thống kê theo Trạng thái</h3>
                  <span className="realtime-tag">Cập nhật realtime</span>
                </div>

                <div className="progress-group">
                  <div className="progress-label-row">
                    <span>Hoàn thành ({stats.completed})</span>
                    <span>{completedPercent}%</span>
                  </div>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill bg-green" style={{ width: `${completedPercent}%` }} />
                  </div>
                </div>

                <div className="progress-group">
                  <div className="progress-label-row">
                    <span>Đang thực hiện ({stats.inProgress})</span>
                    <span>{inProgressPercent}%</span>
                  </div>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill bg-blue" style={{ width: `${inProgressPercent}%` }} />
                  </div>
                </div>

                <div className="progress-group">
                  <div className="progress-label-row">
                    <span>Chờ kiểm tra ({stats.pendingReview})</span>
                    <span>{pendingPercent}%</span>
                  </div>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill bg-orange" style={{ width: `${pendingPercent}%` }} />
                  </div>
                </div>

                <div className="progress-group">
                  <div className="progress-label-row">
                    <span>Quá hạn ({stats.overdueTasks?.length || 0})</span>
                    <span className="text-red">{overduePercent}%</span>
                  </div>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill bg-red" style={{ width: `${overduePercent}%` }} />
                  </div>
                </div>
              </div>

              <div className="content-card">
                <h3 className="text-red card-title-icon">⚠️ Cảnh báo Hạn chót</h3>

                <p className="card-description">
                  Các công việc chưa hoàn thành đã vượt quá Deadline quy định:
                </p>

                {stats.overdueTasks?.length > 0 ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      marginBottom: '16px'
                    }}
                  >
                    {stats.overdueTasks.slice(0, 4).map((item, idx) => (
                      <div
                        key={item.id || idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 12px',
                          backgroundColor: '#fef2f2',
                          border: '1px solid #fecaca',
                          borderRadius: '8px',
                          textAlign: 'left'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: '700', fontSize: '13.5px', color: '#991b1b' }}>
                            [{item.task_code || `TSK-${item.id}`}] {item.title}
                          </div>

                          <div style={{ fontSize: '12px', color: '#7f1d1d', marginTop: '3px' }}>
                            🏢 {item.department_name || 'Chưa có phòng ban'}
                            {' • '}
                            Hạn: {item.due_date_str}
                          </div>
                        </div>

                        <span
                          style={{
                            backgroundColor: '#dc2626',
                            color: '#fff',
                            fontSize: '11px',
                            fontWeight: '700',
                            padding: '4px 9px',
                            borderRadius: '999px',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          Trễ {item.overdue_days || 1} ngày
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '14px',
                      backgroundColor: '#f0fdf4',
                      color: '#166534',
                      borderRadius: '8px',
                      fontSize: '13px',
                      marginBottom: '16px',
                      border: '1px solid #bbf7d0'
                    }}
                  >
                    🎉 Tuyệt vời! Hiện tại không có công việc nào bị quá hạn.
                  </div>
                )}

                <button
                  className="btn-link-all"
                  onClick={() => setActiveTab('task-list')}
                >
                  Xem tất cả trong Danh sách công việc →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* KIỂM TRA KẾT QUẢ */}
        {activeTab === 'review-task' && (
          <div className="tab-pane">
            <div className="task-page-header page-header-center">
              <div className="header-text-box">
                <h1 className="page-main-title">Kiểm tra & Duyệt Kết quả</h1>
                <p className="page-sub-title">
                  Xem xét và đánh giá các báo cáo kết quả công việc từ nhân viên.
                </p>
              </div>
            </div>

            <div className="review-container">
              <div className="review-list">
                {stats.pendingReviewTasks.length > 0 ? (
                  stats.pendingReviewTasks.map(task => {
                    const taskKey = task.id || task.rawId;
                    const reviewState = reviewedTasks[taskKey];

                    if (reviewState) {
                      return (
                        <div key={taskKey} className="reviewed-success-card">
                          <span>
                            {reviewState.isApproved
                              ? `✅ Công việc ${reviewState.displayId} đã được duyệt Đạt và Hoàn thành.`
                              : `⚠️ Công việc ${reviewState.displayId} đã được trả về trạng thái Yêu cầu sửa.`}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div key={taskKey} className="review-card">
                        <div className="card-top-row">
                          <div className="task-meta-info">
                            <span className="task-code">
                              {task.id || `TSK-${task.rawId}`}
                            </span>
                          </div>

                          <div className="submitter-info-row">
                            <span className="meta-label">Người nộp:</span>
                            <span className="submitter-badge">
                              {task.submitter || 'Nhân viên'}
                            </span>
                            <span className="meta-label">Thời điểm:</span>
                            <span className="time-text">{formatVietnamDateTime(task.submitted_at)}</span>
                          </div>
                        </div>

                        <h3 className="card-main-title">{task.title}</h3>

                        <div className="proof-container">
                          <div className="proof-title" style={{ marginBottom: '6px' }}>
                            <span>📎 Nội dung & Bằng chứng kết quả đã gửi:</span>
                          </div>

                          <p className="proof-quote">
                            "{task.submission_content}"
                          </p>

                          {task.proof_link && (
                            <div className="proof-badge">
                              <a
                                href={task.proof_link}
                                target="_blank"
                                rel="noreferrer"
                                className="proof-url"
                              >
                                🔗 {task.proof_label || task.proof_link}
                              </a>
                            </div>
                          )}
                        </div>

                        <div className="card-bottom-row">
                          <div className="reviewer-text">
                            <span>🛡️ Quyền duyệt: <strong>Giám đốc</strong></span>
                          </div>

                          <div className="action-button-group">
                            <button
                              type="button"
                              className="btn-reject-custom"
                              onClick={() => handleReviewCard(task, 'REJECTED')}
                            >
                              ✕ Chưa đạt - Yêu cầu sửa
                            </button>

                            <button
                              type="button"
                              className="btn-approve-custom"
                              onClick={() => handleReviewCard(task, 'COMPLETED')}
                            >
                              ✓ Xác nhận Đạt & Hoàn thành
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="empty-box">
                    Hiện tại không có công việc nào đang chờ duyệt.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODAL TẠO CÔNG VIỆC */}
      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <div className="modal-header-title">
                <span className="modal-icon-plus">+</span>
                <h2>Tạo & Giao Công việc</h2>
              </div>

              <button
                className="modal-close-btn"
                onClick={() => setIsModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="modal-body-form">
              <div className="form-field-group">
                <label>Tiêu đề công việc *</label>

                <input
                  type="text"
                  className="modal-text-input"
                  placeholder="Nhập tên nhiệm vụ..."
                  value={createForm.title}
                  onChange={e =>
                    setCreateForm({
                      ...createForm,
                      title: e.target.value
                    })
                  }
                  required
                />
              </div>

              <div className="form-field-group">
                <label>Mô tả công việc</label>

                <textarea
                  className="modal-text-input"
                  placeholder="Nhập chi tiết mô tả công việc..."
                  value={createForm.description}
                  onChange={e =>
                    setCreateForm({
                      ...createForm,
                      description: e.target.value
                    })
                  }
                  rows="3"
                />
              </div>

              <div className="form-two-cols">
                <div className="form-field-group">
                  <label>Phòng ban phụ trách *</label>

                  <select
                    className="modal-select-input"
                    value={createForm.department_id}
                    onChange={e =>
                      setCreateForm({
                        ...createForm,
                        department_id: e.target.value
                      })
                    }
                    required
                  >
                    <option value="">-- Chọn phòng ban --</option>

                    {departments.map(dept => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field-group">
                  <label>Thời hạn (Deadline) *</label>

                  <input
                    type="date"
                    className="modal-date-input"
                    value={createForm.due_date}
                    onChange={e =>
                      setCreateForm({
                        ...createForm,
                        due_date: e.target.value
                      })
                    }
                    required
                  />
                </div>
              </div>

              <div className="modal-footer-actions">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setIsModalOpen(false)}
                >
                  Hủy
                </button>

                <button
                  type="submit"
                  className="btn-modal-submit"
                  disabled={departments.length === 0}
                >
                  Lưu & Giao việc
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL SỬA CÔNG VIỆC */}
      {isEditModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <div className="modal-header-title">
                <span className="modal-icon-plus">✏️</span>
                <h2>Sửa Thông Tin Công Việc</h2>
              </div>

              <button
                className="modal-close-btn"
                onClick={() => setIsEditModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditModalSubmit} className="modal-body-form">
              <div className="form-field-group">
                <label>Tiêu đề công việc *</label>

                <input
                  type="text"
                  className="modal-text-input"
                  value={editForm.title}
                  onChange={e =>
                    setEditForm({
                      ...editForm,
                      title: e.target.value
                    })
                  }
                  required
                />
              </div>

              <div className="form-field-group">
                <label>Mô tả công việc</label>

                <textarea
                  className="modal-text-input"
                  value={editForm.description}
                  onChange={e =>
                    setEditForm({
                      ...editForm,
                      description: e.target.value
                    })
                  }
                  rows="3"
                />
              </div>

              <div className="form-two-cols">
                <div className="form-field-group">
                  <label>Phòng ban phụ trách *</label>

                  <select
                    className="modal-select-input"
                    value={editForm.department_id}
                    onChange={e =>
                      setEditForm({
                        ...editForm,
                        department_id: e.target.value
                      })
                    }
                    required
                  >
                    <option value="">-- Chọn phòng ban --</option>

                    {departments.map(dept => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field-group">
                  <label>Thời hạn (Deadline) *</label>

                  <input
                    type="date"
                    className="modal-date-input"
                    value={editForm.due_date}
                    onChange={e =>
                      setEditForm({
                        ...editForm,
                        due_date: e.target.value
                      })
                    }
                    required
                  />
                </div>
              </div>

              <div className="modal-footer-actions">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setIsEditModalOpen(false)}
                >
                  Hủy
                </button>

                <button type="submit" className="btn-modal-submit">
                  Cập Nhật
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CHI TIẾT CÔNG VIỆC */}
      {isDetailModalOpen && selectedTaskDetail && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ width: '640px' }}>
            <div className="modal-header">
              <div className="modal-header-title">
                <span className="modal-icon-plus">📋</span>
                <h2>
                  Chi Tiết Công Việc (
                  {selectedTaskDetail.task_code ||
                    selectedTaskDetail.id_code ||
                    `TSK-${selectedTaskDetail.id}`}
                  )
                </h2>
              </div>

              <button
                className="modal-close-btn"
                onClick={() => setIsDetailModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="modal-detail-scroll-body">
              <div style={{ marginBottom: '16px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px'
                  }}
                >
                  <span className="detail-field-label">MÃ & TÊN NHIỆM VỤ</span>

                  {renderStatusBadge(computeRealStatus(selectedTaskDetail))}
                </div>

                <h3
                  style={{
                    fontSize: '17px',
                    fontWeight: '800',
                    color: '#0f172a',
                    margin: 0
                  }}
                >
                  {selectedTaskDetail.title}
                </h3>
              </div>

              <div className="detail-progress-card">
                <div className="detail-progress-header">
                  <span>Mức độ hoàn thành hiện tại:</span>
                  <span className="detail-progress-percent">
                    {selectedTaskDetail.progress || 0}%
                  </span>
                </div>

                <div className="progress-bar-bg" style={{ height: '8px' }}>
                  <div
                    className="progress-bar-fill bg-blue"
                    style={{
                      width: `${selectedTaskDetail.progress || 0}%`,
                      height: '100%'
                    }}
                  />
                </div>
              </div>

              <div className="form-two-cols" style={{ marginBottom: '16px' }}>
                <div>
                  <span className="detail-field-label">PHÒNG BAN PHỤ TRÁCH</span>

                  <div style={{ fontWeight: '700', color: '#0f172a', fontSize: '13.5px' }}>
                    🏢 {selectedTaskDetail.department_name || 'Chưa xếp phòng ban'}
                  </div>

                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                    Nhân viên thuộc phòng ban cùng phối hợp thực hiện
                  </div>
                </div>

                <div>
                  <span className="detail-field-label">HẠN CHÓT (DEADLINE)</span>

                  <div style={{ fontWeight: '700', color: '#e11d48', fontSize: '13.5px' }}>
                    📅 {selectedTaskDetail.due_date
                      ? new Date(selectedTaskDetail.due_date).toLocaleDateString('vi-VN')
                      : selectedTaskDetail.deadline
                        ? new Date(selectedTaskDetail.deadline).toLocaleDateString('vi-VN')
                        : 'Chưa có'}
                  </div>
                </div>
              </div>

              <div className="form-field-group">
                <label className="detail-field-label">MÔ TẢ YÊU CẦU BAN ĐẦU</label>

                <div className="detail-description-box">
                  {selectedTaskDetail.description || 'Không có mô tả chi tiết.'}
                </div>
              </div>

              {/* KẾT QUẢ VÀ BẰNG CHỨNG */}
              <div className="detail-submission-wrapper">
                <h4 className="detail-submission-title">
                  📎 KẾT QUẢ & BẰNG CHỨNG NỘP BÀI
                </h4>

                {selectedTaskDetail.submission_content ||
                selectedTaskDetail.proof_link ? (
                  <div
                    className="proof-container"
                    style={{ margin: 0, padding: '14px' }}
                  >
                    {selectedTaskDetail.submitted_at && (
                      <div
                        style={{
                          fontSize: '11px',
                          color: '#64748b',
                          marginBottom: '6px'
                        }}
                      >
                        ⏳ Thời điểm gửi:{' '}
                        <strong>{formatVietnamDateTime(selectedTaskDetail.submitted_at)}</strong>
                      </div>
                    )}

                    <div
                      style={{
                        fontSize: '12.5px',
                        fontWeight: '700',
                        color: '#334155',
                        marginBottom: '4px'
                      }}
                    >
                      Nội dung báo cáo:
                    </div>

                    <p
                      className="proof-quote"
                      style={{ marginBottom: '10px', fontSize: '13px' }}
                    >
                      "{selectedTaskDetail.submission_content || 'Đã nộp bài kết quả.'}"
                    </p>

                    {selectedTaskDetail.proof_link && (
                      <div className="proof-badge">
                        <a
                          href={selectedTaskDetail.proof_link}
                          target="_blank"
                          rel="noreferrer"
                          className="proof-url"
                        >
                          🔗 {selectedTaskDetail.proof_label ||
                            selectedTaskDetail.proof_link}
                        </a>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="detail-empty-submission">
                    ⏳ Nhân viên đang trong quá trình thực hiện và chưa nộp báo cáo kết quả.
                  </div>
                )}
              </div>

              {/* LỊCH SỬ CẬP NHẬT TIẾN ĐỘ (TaskProgressHistory) */}
              <div className="detail-submission-wrapper">
                <h4 className="detail-submission-title">
                  📈 LỊCH SỬ CẬP NHẬT TIẾN ĐỘ ({taskProgressHistory.length})
                </h4>

                <div className="comments-box">
                  {loadingHistory ? (
                    <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', padding: '8px 0' }}>
                      Đang tải lịch sử tiến độ...
                    </div>
                  ) : taskProgressHistory.length > 0 ? (
                    taskProgressHistory.map(item => (
                      <div key={item.id} className="comment-item">
                        <div
                          className="comment-head"
                          style={{ display: 'flex', justifyContent: 'space-between' }}
                        >
                          <strong style={{ color: '#0369a1' }}>
                            Đạt {item.progress}% • {item.user_name || `User #${item.user_id}`}
                          </strong>
                          <span>
                            {item.created_at
                              ? formatVietnamDateTime(item.created_at)
                              : ''}
                          </span>
                        </div>
                        {item.description && (
                          <p style={{ margin: '3px 0 0', color: '#334155', fontSize: '13px' }}>
                            {item.description}
                          </p>
                        )}
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', padding: '8px 0' }}>
                      Chưa có bản ghi cập nhật tiến độ nào.
                    </div>
                  )}
                </div>
              </div>

              {/* LỊCH SỬ CHUYỂN TRẠNG THÁI (TaskStatusHistory) */}
              <div className="detail-submission-wrapper">
                <h4 className="detail-submission-title">
                  🔄 LỊCH SỬ CHUYỂN TRẠNG THÁI ({taskStatusHistory.length})
                </h4>

                <div className="comments-box">
                  {loadingHistory ? (
                    <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', padding: '8px 0' }}>
                      Đang tải lịch sử trạng thái...
                    </div>
                  ) : taskStatusHistory.length > 0 ? (
                    taskStatusHistory.map(st => (
                      <div key={st.id} className="comment-item">
                        <div
                          className="comment-head"
                          style={{ display: 'flex', justifyContent: 'space-between' }}
                        >
                          <strong style={{ color: '#0f172a' }}>
                            {st.user_name || `User #${st.changed_by}`}
                          </strong>
                          <span>
                            {st.changed_at
                              ? formatVietnamDateTime(st.changed_at)
                              : ''}
                          </span>
                        </div>
                        <p style={{ margin: '3px 0 0', color: '#334155', fontSize: '13px' }}>
                          {st.old_status ? (
                            <>
                              Chuyển từ <strong>{getStatusText(st.old_status)}</strong> sang{' '}
                              <strong style={{ color: '#2563eb' }}>{getStatusText(st.new_status)}</strong>
                            </>
                          ) : (
                            <>
                              Khởi tạo trạng thái{' '}
                              <strong style={{ color: '#2563eb' }}>{getStatusText(st.new_status)}</strong>
                            </>
                          )}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', padding: '8px 0' }}>
                      Chưa có lịch sử chuyển trạng thái.
                    </div>
                  )}
                </div>
              </div>

              {/* TRAO ĐỔI VÀ BÌNH LUẬN */}
              <div className="detail-submission-wrapper">
                <h4 className="detail-submission-title">
                  💬 Trao đổi & Bình luận ({taskComments.length})
                </h4>

                <div className="comments-box" style={{ marginBottom: '10px' }}>
                  {taskComments.length > 0 ? (
                    taskComments.map(cmt => (
                      <div key={cmt.id} className="comment-item">
                        <div
                          className="comment-head"
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between'
                          }}
                        >
                          <strong style={{ color: '#0f172a' }}>
                            {cmt.user_name || `User #${cmt.user_id}`}{' '}

                            <span style={{ color: '#64748b', fontSize: '12px' }}>
                              {['GiamDoc', 'Giam_Doc', 'Director'].includes(cmt.user_role)
                                ? '(Giám đốc)'
                                : '(Nhân viên)'}
                            </span>
                          </strong>

                          <span>
                            {cmt.created_at
                              ? formatVietnamDateTime(cmt.created_at)
                              : ''}
                          </span>
                        </div>

                        <p
                          style={{
                            margin: '3px 0 0',
                            color: '#334155',
                            fontSize: '13px'
                          }}
                        >
                          {cmt.content}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div
                      style={{
                        textAlign: 'center',
                        color: '#94a3b8',
                        fontSize: '12.5px',
                        padding: '8px 0'
                      }}
                    >
                      Chưa có bình luận nào cho công việc này.
                    </div>
                  )}
                </div>

                <form
                  onSubmit={handleSendDirectorComment}
                  style={{ display: 'flex', gap: '8px' }}
                >
                  <input
                    type="text"
                    className="modal-text-input"
                    placeholder="Nhập phản hồi hoặc chỉ đạo cho nhân viên..."
                    value={directorComment}
                    onChange={e => setDirectorComment(e.target.value)}
                    maxLength={2000}
                    required
                    style={{ flex: 1, padding: '8px 12px' }}
                  />

                  <button
                    type="submit"
                    className="btn-modal-submit"
                    disabled={sendingDirectorComment || !directorComment.trim()}
                    style={{ padding: '8px 16px' }}
                  >
                    {sendingDirectorComment ? 'Đang gửi...' : 'Gửi'}
                  </button>
                </form>
              </div>

              {/* DUYỆT KẾT QUẢ */}
              {computeRealStatus(selectedTaskDetail) === 'CHO_KIEM_TRA' && (
                <div className="detail-review-actions">
                  <button
                    type="button"
                    className="btn-reject-custom"
                    onClick={() => {
                      handleReviewCard(selectedTaskDetail, 'REJECTED');
                      setIsDetailModalOpen(false);
                    }}
                  >
                    ✕ Yêu cầu làm lại
                  </button>

                  <button
                    type="button"
                    className="btn-approve-custom"
                    onClick={() => {
                      handleReviewCard(selectedTaskDetail, 'COMPLETED');
                      setIsDetailModalOpen(false);
                    }}
                  >
                    ✓ Duyệt Đạt & Hoàn thành
                  </button>
                </div>
              )}

              <div className="modal-footer-actions" style={{ marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setIsDetailModalOpen(false)}
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}