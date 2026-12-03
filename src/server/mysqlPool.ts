import 'dotenv/config';
import mysql from 'mysql2/promise';
import { getMysqlConnectionOptions } from './mysqlConnection.mjs';

const connectionLimit = Number(process.env.DB_POOL_SIZE || 10);

if (!Number.isInteger(connectionLimit) || connectionLimit < 1) {
  throw new Error('DB_POOL_SIZE must be a positive integer.');
}

export const mysqlPool = mysql.createPool({
  ...getMysqlConnectionOptions(),
  waitForConnections: true,
  connectionLimit,
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: 'Z',
  enableKeepAlive: true
});
