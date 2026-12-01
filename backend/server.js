import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import adminRoutes from './modules/admin/admin.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import directorRoutes from './modules/director/director.routes.js';
import employeeRoutes from './modules/employee/employee.routes.js';

const app = express();
const server = http.createServer(app);

// Khởi tạo Socket.io với CORS
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
  }
});

// Lưu biến io vào app để các Controller gọi được qua req.app.get('io')
app.set('io', io);

io.on('connection', (socket) => {
  console.log(`🔌 Client kết nối Socket: ${socket.id}`);

  // Client tham gia phòng riêng theo userId và role (vd: user_2, role_GiamDoc)
  socket.on('join_room', ({ userId, role }) => {
    if (userId) socket.join(`user_${userId}`);
    if (role) socket.join(`role_${role}`);
    console.log(`👤 User #${userId} (${role}) đã tham gia phòng thông báo real-time`);
  });

  socket.on('disconnect', () => {
    console.log(`❌ Client ngắt kết nối: ${socket.id}`);
  });
});

app.use(cors());
app.use(express.json());

// Đăng ký các API routes
app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/director', directorRoutes);
app.use('/api/employee', employeeRoutes);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`✅ Backend server & Socket.io đang chạy tại http://localhost:${PORT}`);
});