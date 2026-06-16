const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.post("/register", asyncHandler(async (req, res) => {
  const { fullName, email, password } = req.body;
  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ message: "Vui lòng nhập đủ thông tin; mật khẩu tối thiểu 6 ký tự." });
  }

  const pool = await getPool();
  const exists = await pool.request()
    .input("Email", sql.NVarChar(100), email.trim().toLowerCase())
    .query("SELECT UserId FROM Users WHERE Email = @Email");
  if (exists.recordset.length) {
    return res.status(409).json({ message: "Email đã được sử dụng." });
  }

  const hash = await bcrypt.hash(password, 10);
  const result = await pool.request()
    .input("FullName", sql.NVarChar(100), fullName.trim())
    .input("Email", sql.NVarChar(100), email.trim().toLowerCase())
    .input("PasswordHash", sql.NVarChar(255), hash)
    .query(`
      INSERT INTO Users (FullName, Email, PasswordHash)
      OUTPUT INSERTED.UserId, INSERTED.FullName, INSERTED.Email, INSERTED.Role, INSERTED.Status
      VALUES (@FullName, @Email, @PasswordHash)
    `);
  res.status(201).json({ user: result.recordset[0] });
}));

router.post("/login", asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const pool = await getPool();
  const result = await pool.request()
    .input("Email", sql.NVarChar(100), email?.trim().toLowerCase())
    .query("SELECT * FROM Users WHERE Email = @Email");
  const user = result.recordset[0];

  if (!user || !(await bcrypt.compare(password || "", user.PasswordHash))) {
    return res.status(401).json({ message: "Email hoặc mật khẩu không đúng." });
  }
  if (user.Status !== "Active") {
    return res.status(403).json({ message: "Tài khoản đang bị khóa." });
  }

  const payload = { id: user.UserId, role: user.Role, email: user.Email };
  const token = jwt.sign(payload, process.env.JWT_SECRET || "flashcard_secret_key", { expiresIn: "7d" });
  res.json({
    token,
    user: {
      UserId: user.UserId,
      FullName: user.FullName,
      Email: user.Email,
      Role: user.Role,
      Status: user.Status
    }
  });
}));

router.get("/me", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .query("SELECT UserId, FullName, Email, Role, Status, CreatedAt FROM Users WHERE UserId = @UserId");
  if (!result.recordset[0]) return res.status(404).json({ message: "Không tìm thấy người dùng." });
  res.json(result.recordset[0]);
}));

module.exports = router;
