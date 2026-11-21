import bcrypt from 'bcryptjs';
import db from '../../config/db.js';

/**
 * @desc    Lấy dữ liệu thống kê tổng quan cho Admin Dashboard
 * @route   GET /api/admin/dashboard
 * @access  Private (Admin)
 */
export const getAdminDashboardData = async (req, res) => {
  try {
    const [[{ totalUsers }]] = await db.query('SELECT COUNT(*) AS totalUsers FROM users');
    const [[{ activeUsers }]] = await db.query("SELECT COUNT(*) AS activeUsers FROM users WHERE status = 'ACTIVE' OR status = 1 OR status = '1'");
    const [[{ lockedUsers }]] = await db.query("SELECT COUNT(*) AS lockedUsers FROM users WHERE status = 'LOCKED' OR status = 0 OR status = '0'");
    const [[{ totalTasks }]] = await db.query('SELECT COUNT(*) AS totalTasks FROM tasks');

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
 * @desc    Lấy danh sách nhân viên thuộc phòng ban theo ID hoặc Tên phòng ban
 * @route   GET /api/admin/departments/:id/employees
 * @access  Private (Admin / Director)
 */
export const getEmployeesByDepartment = async (req, res) => {
  try {
    const rawId = req.params.id;
    const numericId = Number(rawId) || 0;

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
          OR u.department_id = ?
          OR d.id = ?
          OR d.name = ?
       ORDER BY u.id DESC`,
      [numericId, rawId, numericId, rawId]
    );

    console.log(`==> [DEBUG API SUCCESS] Lấy được ${employees.length} nhân viên cho phòng ban [${rawId}]`);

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

/**
 * @desc    Cập nhật thông tin người dùng & Đặt lại mật khẩu mới (nếu có nhập)
 * @route   PUT /api/admin/users/:id
 * @access  Private (Admin)
 */
export const updateUser = async (req, res) => {
  try {
    const userId = req.params.id;
    const { full_name, username, email, role, department_id, password } = req.body;

    if (!full_name || !username) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ họ tên và tên đăng nhập.' });
    }

    const deptId = role === 'NhanVien' ? (department_id || null) : null;

    // 1. Cập nhật thông tin cơ bản
    await db.query(
      `UPDATE users 
       SET full_name = ?, username = ?, email = ?, role = ?, department_id = ?
       WHERE id = ?`,
      [full_name.trim(), username.trim(), (email || username).trim(), role, deptId, userId]
    );

    // 2. Nếu Admin có nhập mật khẩu mới -> Mã hóa bcrypt và cập nhật mật khẩu
    if (password && password.trim() !== '') {
      if (password.trim().length < 6) {
        return res.status(422).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      }
      const hashedPassword = await bcrypt.hash(password.trim(), 10);
      await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);
    }

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin người dùng thành công.'
    });
  } catch (error) {
    console.error('Lỗi updateUser:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi cập nhật thông tin người dùng.'
    });
  }
};