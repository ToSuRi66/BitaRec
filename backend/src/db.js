import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
    host: process.env.DB_HOST || 'db',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'bitarec_db',
    user: process.env.DB_USER || 'pescador',
    password: process.env.DB_PASSWORD || 'pescapassword',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

export async function checkDbConnection() {
    const [rows] = await pool.query('SELECT 1 AS ok');
    return rows?.[0]?.ok === 1;
}
