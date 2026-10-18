// Ví dụ hàm lấy danh sách thống kê hoặc người dùng cho Admin
export const getAdminDashboardData = async (req, res) => {
  try {
    // Giả định truy vấn từ DB (sử dụng config/db.js)
    const stats = {
      totalUsers: 120,
      totalOrders: 45,
      revenue: "$12,500"
    };

    return res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};