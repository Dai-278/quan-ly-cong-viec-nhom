import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '27082004',
  database: process.env.DB_NAME || 'quanlycongviecnhom',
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

// Đảm bảo dòng này là export default:
export default pool;