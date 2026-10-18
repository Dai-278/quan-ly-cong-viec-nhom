-- Tạo tài khoản Admin mặc định (Pass: admin123 - đã hash bằng bcrypt)
INSERT INTO users (username, email, password, role) 
VALUES ('admin', 'admin@gmail.com', '$2b$10$e.1Xg9jA8H.6qYx/7d4D.uO2q8eP4Z7hW', 'admin');

-- Tạo thử vài đơn hàng để Admin Dashboard lấy thông tin
INSERT INTO orders (user_id, total_amount, status) VALUES 
(1, 150000, 'completed'),
(1, 300000, 'completed');