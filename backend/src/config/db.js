require("dotenv").config();

const sql = require("mssql/msnodesqlv8");
const nativeSql = require("msnodesqlv8");

const server = process.env.DB_SERVER || "localhost\\SQLEXPRESS";
const database = process.env.DB_DATABASE || "VocabularyFlashcardDB";
const odbcDriver = process.env.DB_ODBC_DRIVER || "ODBC Driver 18 for SQL Server";
const connectionString = [
  `Driver={${odbcDriver}}`,
  `Server=${server}`,
  `Database=${database}`,
  "Trusted_Connection=Yes",
  "Encrypt=No",
  "TrustServerCertificate=Yes"
].join(";");

const config = {
  server,
  database,
  driver: "msnodesqlv8",
  connectionString,
  options: {
    trustedConnection: true,
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

function formatSqlError(error) {
  const source = error?.sqlDiagnostic || error?.originalError || error;

  return {
    name: error?.name,
    message: source?.message || error?.message || String(error),
    code: source?.code || error?.code,
    sqlState: source?.sqlState,
    details: source?.details || error?.details
  };
}

function diagnoseNativeConnection() {
  return new Promise((resolve) => {
    nativeSql.open(connectionString, (error, connection) => {
      if (connection) connection.close(() => {});
      resolve(error || null);
    });
  });
}

const poolPromise = new sql.ConnectionPool(config)
  .connect()
  .then((pool) => {
    pool.on("error", (error) => {
      console.error("SQL Server connection pool error:");
      console.error(formatSqlError(error));
    });
    return pool;
  })
  .catch(async (error) => {
    error.sqlDiagnostic = await diagnoseNativeConnection();
    console.error("Không thể kết nối SQL Server:");
    console.error(formatSqlError(error));
    throw error;
  });

function connectDatabase() {
  return poolPromise;
}

function getPool() {
  return poolPromise;
}

module.exports = {
  sql,
  config,
  poolPromise,
  getPool,
  connectDatabase,
  formatSqlError,
  connectionString
};
