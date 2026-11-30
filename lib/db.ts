import mysql, { type Pool } from "mysql2/promise";

const globalForDb = globalThis as typeof globalThis & { hotelDbPool?: Pool };

function createPool(): Pool {
  const required = ["TIDB_HOST", "TIDB_USER", "TIDB_PASSWORD", "TIDB_DATABASE"] as const;
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Konfigurasi database belum lengkap: ${missing.join(", ")}`);
  }

  return mysql.createPool({
    host: process.env.TIDB_HOST,
    port: Number(process.env.TIDB_PORT || 4000),
    user: process.env.TIDB_USER,
    password: process.env.TIDB_PASSWORD,
    database: process.env.TIDB_DATABASE,
    waitForConnections: true,
    connectionLimit: 5,
    maxIdle: 2,
    idleTimeout: 60_000,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    ssl: process.env.TIDB_ENABLE_SSL === "false"
      ? undefined
      : { minVersion: "TLSv1.2" },
    timezone: "Z",
    dateStrings: ["DATE"],
  });
}

export function getDb(): Pool {
  if (!globalForDb.hotelDbPool) globalForDb.hotelDbPool = createPool();
  return globalForDb.hotelDbPool;
}
