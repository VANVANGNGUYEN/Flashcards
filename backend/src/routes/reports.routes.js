const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.post("/", auth, asyncHandler(async (req, res) => {
  const { setId, reason } = req.body;
  if (!reason?.trim()) return res.status(400).json({ message: "Vui lòng nhập lý do báo cáo." });
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id)
    .input("SetId", sql.Int, setId).input("Reason", sql.NVarChar(500), reason.trim())
    .query("INSERT INTO Reports(UserId,SetId,Reason) OUTPUT INSERTED.* VALUES(@UserId,@SetId,@Reason)");
  res.status(201).json(result.recordset[0]);
}));

module.exports = router;
