import jwt from 'jsonwebtoken';

export const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ 
      success: false, 
      message: 'Yêu cầu truy cập bị từ chối. Vui lòng đăng nhập.' 
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    // Đã sửa Secret Key đồng bộ với Controller: 'Secret_Key_Demo'
    const decoded = jwt.verify(
      token, 
      process.env.JWT_SECRET || 'Secret_Key_Demo'
    );
    
    req.user = decoded; // Dữ liệu chứa { id, username, role, ... }
    next();
  } catch (error) {
    console.error('Lỗi Verify JWT:', error.message); // Log lý do chính xác trên terminal backend
    return res.status(401).json({ 
      success: false, 
      message: 'Token không hợp lệ hoặc đã hết hạn.' 
    });
  }
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: 'Bạn không có quyền thực hiện thao tác này.' 
      });
    }
    next();
  };
};