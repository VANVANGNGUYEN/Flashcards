const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { createNotification } = require("../utils/notifications");

const router = express.Router();
router.use(auth, admin);

router.get("/dashboard", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM users) AS "TotalUsers",
      (SELECT COUNT(*)::int FROM flashcardsets) AS "TotalSets",
      (SELECT COUNT(*)::int FROM flashcards) AS "TotalCards",
      (SELECT COALESCE(SUM(studycount),0)::int FROM flashcardsets) AS "TotalStudies"`);
  res.json(result.rows[0]);
}));

router.get("/users", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.query(`SELECT userid AS "UserId",fullname AS "FullName",email AS "Email",
    role AS "Role",status AS "Status",createdat AS "CreatedAt" FROM users ORDER BY createdat DESC`);
  res.json(result.rows);
}));

router.put("/users/:id/status", asyncHandler(async (req, res) => {
  const status = req.body.status === "Locked" ? "Locked" : "Active";
  const pool = await getPool();
  const result = await pool.query("UPDATE users SET status=$1 WHERE userid=$2 RETURNING userid AS \"UserId\",status AS \"Status\"", [status, req.params.id]);
  res.json(result.rows[0]);
}));

router.put("/users/:id/role", asyncHandler(async (req, res) => {
  const role = req.body.role === "Admin" ? "Admin" : "User";
  const pool = await getPool();
  const result = await pool.query("UPDATE users SET role=$1 WHERE userid=$2 RETURNING userid AS \"UserId\",role AS \"Role\"", [role, req.params.id]);
  res.json(result.rows[0]);
}));

router.get("/sets", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT s.setid AS "SetId",s.userid AS "UserId",s.title AS "Title",s.description AS "Description",
      s.ispublic AS "IsPublic",s.ishidden AS "IsHidden",s.approvalstatus AS "ApprovalStatus",
      s.studycount AS "StudyCount",s.viewcount AS "ViewCount",s.createdat AS "CreatedAt",
      u.fullname AS "AuthorName",(SELECT COUNT(*)::int FROM flashcards f WHERE f.setid=s.setid) AS "CardCount"
    FROM flashcardsets s JOIN users u ON u.userid=s.userid ORDER BY s.createdat DESC`);
  res.json(result.rows);
}));

router.delete("/sets/:id", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.query("DELETE FROM flashcardsets WHERE setid=$1", [req.params.id]);
  res.json({ message: "Đã xóa bộ từ." });
}));

router.put("/sets/:id/hide", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    UPDATE flashcardsets SET ishidden=$1,
      approvalstatus=CASE WHEN $1=true THEN 'Hidden' WHEN approvalstatus='Hidden' THEN 'Approved' ELSE approvalstatus END
    WHERE setid=$2 RETURNING *`, [Boolean(req.body.isHidden), req.params.id]);
  res.json(result.rows[0]);
}));

router.get("/pending-sets", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT s.setid AS "SetId",s.title AS "Title",s.description AS "Description",s.createdat AS "CreatedAt",
      u.fullname AS "AuthorName",u.email AS "Email",
      (SELECT COUNT(*)::int FROM flashcards f WHERE f.setid=s.setid) AS "CardCount"
    FROM flashcardsets s JOIN users u ON u.userid=s.userid
    WHERE s.approvalstatus='Pending' ORDER BY s.createdat ASC`);
  res.json(result.rows);
}));

router.put("/sets/:id/approval", asyncHandler(async (req, res) => {
  const status = req.body.status === "Approved" ? "Approved" : "Rejected";
  const pool = await getPool();
  const result = await pool.query(`
    UPDATE flashcardsets SET approvalstatus=$1,rejectionreason=CASE WHEN $1='Rejected' THEN $2 ELSE NULL END,ishidden=false
    WHERE setid=$3
    RETURNING setid AS "SetId",userid AS "UserId",title AS "Title",approvalstatus AS "ApprovalStatus"`,
    [status, req.body.reason?.trim() || null, req.params.id]);
  const set = result.rows[0];
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ." });
  await createNotification(
    pool,
    set.UserId,
    status === "Approved" ? "Bộ từ đã được duyệt" : "Bộ từ chưa được duyệt",
    status === "Approved" ? `Bộ từ "${set.Title}" đã được công khai.` : `Bộ từ "${set.Title}" bị từ chối. ${req.body.reason?.trim() || ""}`,
    status === "Approved" ? "success" : "warning",
    `set-detail.html?id=${set.SetId}`
  );
  res.json(set);
}));

router.get("/reports", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT r.reportid AS "ReportId",r.userid AS "UserId",r.setid AS "SetId",r.reason AS "Reason",
      r.status AS "Status",r.createdat AS "CreatedAt",u.fullname AS "ReporterName",s.title AS "SetTitle"
    FROM reports r JOIN users u ON u.userid=r.userid JOIN flashcardsets s ON s.setid=r.setid
    ORDER BY CASE WHEN r.status='Pending' THEN 0 ELSE 1 END,r.createdat DESC`);
  res.json(result.rows);
}));

router.put("/reports/:id/status", asyncHandler(async (req, res) => {
  const status = req.body.status === "Resolved" ? "Resolved" : "Pending";
  const pool = await getPool();
  const result = await pool.query("UPDATE reports SET status=$1 WHERE reportid=$2 RETURNING reportid AS \"ReportId\",status AS \"Status\"", [status, req.params.id]);
  res.json(result.rows[0]);
}));

module.exports = router;
