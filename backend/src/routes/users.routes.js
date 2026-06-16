const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get("/me", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`SELECT userid AS "UserId",fullname AS "FullName",email AS "Email",
    role AS "Role",status AS "Status",createdat AS "CreatedAt" FROM users WHERE userid=$1`, [req.user.id]);
  if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy người dùng." });
  res.json(result.rows[0]);
}));

module.exports = router;
