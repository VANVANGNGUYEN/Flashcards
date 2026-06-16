const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

function publicUser(row) {
  return {
    UserId: row.userid,
    FullName: row.fullname,
    Email: row.email,
    Role: row.role,
    Status: row.status,
    CreatedAt: row.createdat
  };
}

router.post("/register", asyncHandler(async (req, res) => {
  const { fullName, email, password } = req.body;
  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ message: "Vui lòng nhập đủ thông tin; mật khẩu tối thiểu 6 ký tự." });
  }
  const pool = await getPool();
  const exists = await pool.query("SELECT userid FROM users WHERE email=$1", [email.trim().toLowerCase()]);
  if (exists.rows.length) return res.status(409).json({ message: "Email đã được sử dụng." });
  const hash = await bcrypt.hash(password, 10);
  const result = await pool.query(`
    INSERT INTO users(fullname,email,passwordhash)
    VALUES($1,$2,$3)
    RETURNING userid,fullname,email,role,status,createdat`,
    [fullName.trim(), email.trim().toLowerCase(), hash]
  );
  res.status(201).json({ user: publicUser(result.rows[0]) });
}));

router.post("/login", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query("SELECT * FROM users WHERE email=$1", [req.body.email?.trim().toLowerCase()]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(req.body.password || "", user.passwordhash))) {
    return res.status(401).json({ message: "Email hoặc mật khẩu không đúng." });
  }
  if (user.status !== "Active") return res.status(403).json({ message: "Tài khoản đang bị khóa." });
  const payload = { id: user.userid, role: user.role, email: user.email };
  const token = jwt.sign(payload, process.env.JWT_SECRET || "flashcard_secret_key", { expiresIn: "7d" });
  res.json({ token, user: publicUser(user) });
}));

router.get("/me", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query("SELECT userid,fullname,email,role,status,createdat FROM users WHERE userid=$1", [req.user.id]);
  if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy người dùng." });
  res.json(publicUser(result.rows[0]));
}));

module.exports = router;
