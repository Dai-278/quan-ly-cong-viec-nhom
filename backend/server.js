import express from 'express';
import cors from 'cors';
import adminRoutes from './modules/admin/admin.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import directorRoutes from './modules/director/director.routes.js';
import employeeRoutes from './modules/employee/employee.routes.js';

const app = express();

app.use(cors());
app.use(express.json());

// Đăng ký các API routes
app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/director', directorRoutes);
app.use('/api/employee', employeeRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`✅ Backend server đang chạy tại http://localhost:${PORT}`);
});
