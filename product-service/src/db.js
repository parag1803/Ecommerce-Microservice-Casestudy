import mysql from "mysql2/promise";

let pool;

export async function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || "localhost",
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "rootpassword",
      database: process.env.DB_NAME || "marketplace",
      waitForConnections: true,
      connectionLimit: 10,
    });
  }
  return pool;
}

