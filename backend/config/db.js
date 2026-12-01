
import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

pool.getConnection()
  .then((conn) => {
    console.log('Da ket noi Database MySQL');
    conn.release();
  })
  .catch((err) => {
    console.error('Loi ket noi Database:', err.message);
  });

export default pool;
