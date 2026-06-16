require("dotenv").config();

const { Pool } = require("pg");

if (!process.env.DATABASE_URL) {
  throw new Error("Thiếu DATABASE_URL trong backend/.env");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

pool.on("error", (error) => {
  console.error("PostgreSQL pool error:");
  console.error(formatDbError(error));
});

function formatDbError(error) {
  return {
    name: error?.name,
    message: error?.message || String(error),
    code: error?.code,
    detail: error?.detail,
    table: error?.table,
    constraint: error?.constraint
  };
}

function query(text, params = []) {
  return pool.query(text, params);
}

async function getPool() {
  return pool;
}

const poolPromise = pool.query("SELECT 1").then(() => pool);

const sql = {
  Int: "int",
  Bit: "boolean",
  DateTime: "datetime",
  Date: "date",
  NVarChar: () => "text",
  MAX: "max"
};

module.exports = {
  pool,
  query,
  getPool,
  poolPromise,
  connectDatabase: getPool,
  formatSqlError: formatDbError,
  formatDbError,
  sql,
  config: { database: "Neon PostgreSQL" }
};
