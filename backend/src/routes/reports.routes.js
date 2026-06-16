const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.post("/", auth, asyncHandler(async (req, res) => {
  const { setId, reason } = req.body;
  if (!reason?.trim()) return res.status(400).json({ message: "Lý do báo cáo là bắt buộc." });
  const pool = await getPool();
  const result = await pool.query(`
    INSERT INTO reports(userid,setid,reason)
    VALUES($1,$2,$3)
    RETURNING reportid AS "ReportId",userid AS "UserId",setid AS "SetId",reason AS "Reason",status AS "Status",createdat AS "CreatedAt"`,
    [req.user.id, setId, reason.trim()]);
  res.status(201).json(result.rows[0]);
}));

module.exports = router;
