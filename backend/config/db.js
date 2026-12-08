import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '27082004',
  database: process.env.DB_NAME || 'quanlycongviecnhom',
  timezone: '+00:00',
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

pool.getConnection()
  .then((conn) => {
    console.log('✅ Đã kết nối Database MySQL thành công');
    conn.release();
  })
  .catch((err) => {
    console.error('❌ Lỗi kết nối Database:', err.message);
  });

export default pool;