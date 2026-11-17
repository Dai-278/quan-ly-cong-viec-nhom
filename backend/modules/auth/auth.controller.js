import db from '../../config/db.js';

/**
 * @desc    Lấy dữ liệu thống kê tổng quan cho Admin Dashboard
 * @route   GET /api/admin/dashboard
 * @access  Private (Admin)
 */
export const getAdminDashboardData = async (req, res) => {
  try {
    // 1. Đếm tổng số người dùng
    const [[{ totalUsers }]] = await db.query(
      'SELECT COUNT(*) AS totalUsers FROM users'
    );

    // 2. Đếm số tài khoản đang hoạt động (ACTIVE hoặc status = 1)
    const [[{ activeUsers }]] = await db.query(
      "SELECT COUNT(*) AS activeUsers FROM users WHERE status = 'ACTIVE' OR status = 1 OR status = '1'"
    );

    // 3. Đếm số tài khoản bị khóa (LOCKED hoặc status = 0)
    const [[{ lockedUsers }]] = await db.query(
      "SELECT COUNT(*) AS lockedUsers FROM users WHERE status = 'LOCKED' OR status = 0 OR status = '0'"
    );

    // 4. Đếm tổng số công việc trong toàn hệ thống
    const [[{ totalTasks }]] = await db.query(
      'SELECT COUNT(*) AS totalTasks FROM tasks'
    );

    // Trả về dữ liệu thực tế từ MySQL
    return res.status(200).json({
      success: true,
      data: {
        totalUsers: totalUsers || 0,
        activeUsers: activeUsers || 0,
        lockedUsers: lockedUsers || 0,
        totalTasks: totalTasks || 0
      }
    });

  } catch (error) {
    console.error('Lỗi khi lấy dữ liệu Admin Dashboard:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Không thể lấy dữ liệu thống kê từ máy chủ.' 
    });
  }
};

/**
 * @desc    Lấy danh sách nhân viên thuộc phòng ban theo ID phòng ban
 * @route   GET /api/admin/departments/:id/employees
 * @access  Private (Admin / Director)
 */
export const getEmployeesByDepartment = async (req, res) => {
  try {
    const deptId = Number(req.params.id);

    const [employees] = await db.query(
      `SELECT 
        u.id, 
        u.full_name, 
        u.username, 
        u.email, 
        u.role,
        u.status,
        d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.department_id = ? 
          OR u.department_id = (SELECT id FROM departments WHERE id = ? LIMIT 1)
       ORDER BY u.id DESC`,
      [deptId, deptId]
    );

    return res.status(200).json({
      success: true,
      data: employees
    });
  } catch (error) {
    console.error('Lỗi getEmployeesByDepartment:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Lỗi máy chủ khi lấy danh sách nhân viên thuộc phòng ban.', 
      error: error.message 
    });
  }
};