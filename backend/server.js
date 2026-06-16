require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { poolPromise, config, formatSqlError } = require("./src/config/db");

const app = express();
const port = Number(process.env.PORT || 5000);

const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "https://flashcards-d8i.pages.dev",
  "https://flashcards.flare-1.com",
  process.env.FRONTEND_URL
].filter(Boolean);

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Origin không được CORS cho phép."));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.get("/", (_req, res) => {
  res.type("text/plain").send("Flashcards backend is running");
});

app.get("/api/health", (_req, res) => {
  res.json({
    message: "Backend is running",
    status: "OK"
  });
});

app.get("/api", (_req, res) => {
  res.json({
    message: "Backend is running",
    status: "OK"
  });
});
app.use("/api/auth", require("./src/routes/auth.routes"));
app.use("/api/users", require("./src/routes/users.routes"));
app.use("/api/sets", require("./src/routes/sets.routes"));
app.use("/api", require("./src/routes/cards.routes"));
app.use("/api/progress", require("./src/routes/progress.routes"));
app.use("/api/quiz", require("./src/routes/quiz.routes"));
app.use("/api/favorites", require("./src/routes/favorites.routes"));
app.use("/api/reports", require("./src/routes/reports.routes"));
app.use("/api/smart-learning", require("./src/routes/smartLearning.routes"));
app.use("/api/games", require("./src/routes/games.routes"));
app.use("/api/import", require("./src/routes/import.routes"));
app.use("/api/profile", require("./src/routes/profile.routes"));
app.use("/api/leaderboard", require("./src/routes/leaderboard.routes"));
app.use("/api/ratings", require("./src/routes/ratings.routes"));
app.use("/api/card-reports", require("./src/routes/cardReports.routes"));
app.use("/api/notifications", require("./src/routes/notifications.routes"));
app.use("/api/practice-tests", require("./src/routes/practiceTests.routes"));
app.use("/api/analytics", require("./src/routes/analytics.routes"));
app.use("/api/export", require("./src/routes/export.routes"));
app.use("/api/text-generator", require("./src/routes/textGenerator.routes"));
app.use("/api/badges", require("./src/routes/badges.routes"));
app.use("/api/missions", require("./src/routes/missions.routes"));
app.use("/api/groups", require("./src/routes/groups.routes"));
app.use("/api/learning-reports", require("./src/routes/learningReports.routes"));
app.use("/api/admin", require("./src/routes/admin.routes"));

app.use((err, _req, res, _next) => {
  console.error("Backend request error:");
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || "Đã có lỗi xảy ra trên máy chủ."
  });
});

async function start() {
  try {
    await poolPromise;

    app.listen(port, () => {
      console.log(`Backend running at http://localhost:${port}`);
      console.log("Connected to Neon PostgreSQL");
      console.log(`Database: ${config.database}`);
    });
  } catch (error) {
    console.error("Backend không thể khởi động vì kết nối database thất bại:");
    console.error(formatSqlError(error));
    process.exit(1);
  }
}

start();
