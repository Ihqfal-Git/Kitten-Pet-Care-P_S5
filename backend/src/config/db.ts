import mysql from 'mysql2/promise';
import './env';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'kitten_pet_care',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 100,
  connectTimeout: 10_000,
  stringifyObjects: true,
  timezone: '+07:00',
  dateStrings: ['DATE'],
});

