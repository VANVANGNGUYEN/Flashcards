const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(auth);

router.get("/", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`SELECT notificationid AS "NotificationId",userid AS "UserId",title AS "Title",
    message AS "Message",type AS "Type",isread AS "IsRead",linkurl AS "LinkUrl",createdat AS "CreatedAt"
    FROM notifications WHERE userid=$1 ORDER BY createdat DESC`, [req.user.id]);
  res.json(result.rows);
}));

router.get("/unread-count", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query("SELECT COUNT(*)::int AS \"unreadCount\" FROM notifications WHERE userid=$1 AND isread=false", [req.user.id]);
  res.json(result.rows[0]);
}));

router.put("/read-all", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.query("UPDATE notifications SET isread=true WHERE userid=$1", [req.user.id]);
  res.json({ message: "Đã đọc tất cả." });
}));

router.put("/:id/read", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.query("UPDATE notifications SET isread=true WHERE notificationid=$1 AND userid=$2", [req.params.id, req.user.id]);
  res.json({ message: "Đã đọc." });
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.query("DELETE FROM notifications WHERE notificationid=$1 AND userid=$2", [req.params.id, req.user.id]);
  res.json({ message: "Đã xóa." });
}));

module.exports = router;
