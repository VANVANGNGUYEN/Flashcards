const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { createNotification } = require("../utils/notifications");

const router = express.Router();
router.use(auth, admin);

router.get("/dashboard", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT
      (SELECT COUNT(*) FROM Users) TotalUsers,
      (SELECT COUNT(*) FROM FlashcardSets) TotalSets,
      (SELECT COUNT(*) FROM Flashcards) TotalCards,
      (SELECT ISNULL(SUM(StudyCount),0) FROM FlashcardSets) TotalStudies
  `);
  res.json(result.recordset[0]);
}));

router.get("/users", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .query("SELECT UserId,FullName,Email,Role,Status,CreatedAt FROM Users ORDER BY CreatedAt DESC");
  res.json(result.recordset);
}));

router.put("/users/:id/status", asyncHandler(async (req, res) => {
  const status = req.body.status === "Locked" ? "Locked" : "Active";
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.params.id)
    .input("Status", sql.NVarChar(20), status)
    .query("UPDATE Users SET Status=@Status OUTPUT INSERTED.UserId,INSERTED.Status WHERE UserId=@UserId");
  res.json(result.recordset[0]);
}));

router.put("/users/:id/role", asyncHandler(async (req, res) => {
  const role = req.body.role === "Admin" ? "Admin" : "User";
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.params.id)
    .input("Role", sql.NVarChar(20), role)
    .query("UPDATE Users SET Role=@Role OUTPUT INSERTED.UserId,INSERTED.Role WHERE UserId=@UserId");
  res.json(result.recordset[0]);
}));

router.get("/sets", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`SELECT s.*,u.FullName AuthorName,
    (SELECT COUNT(*) FROM Flashcards f WHERE f.SetId=s.SetId) CardCount
    FROM FlashcardSets s JOIN Users u ON u.UserId=s.UserId ORDER BY s.CreatedAt DESC`);
  res.json(result.recordset);
}));

router.delete("/sets/:id", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.request().input("SetId", sql.Int, req.params.id)
    .query("DELETE FROM FlashcardSets WHERE SetId=@SetId");
  res.json({ message: "Đã xóa bộ từ." });
}));

router.put("/sets/:id/hide", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("SetId", sql.Int, req.params.id)
    .input("IsHidden", sql.Bit, Boolean(req.body.isHidden))
    .query(`UPDATE FlashcardSets SET IsHidden=@IsHidden,
      ApprovalStatus=CASE WHEN @IsHidden=1 THEN N'Hidden' WHEN ApprovalStatus=N'Hidden' THEN N'Approved' ELSE ApprovalStatus END
      OUTPUT INSERTED.* WHERE SetId=@SetId`);
  res.json(result.recordset[0]);
}));

router.get("/pending-sets", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT s.*,u.FullName AuthorName,u.Email,
      (SELECT COUNT(*) FROM Flashcards f WHERE f.SetId=s.SetId) CardCount
    FROM FlashcardSets s JOIN Users u ON u.UserId=s.UserId
    WHERE s.ApprovalStatus=N'Pending'
    ORDER BY s.CreatedAt ASC`);
  res.json(result.recordset);
}));

router.put("/sets/:id/approval", asyncHandler(async (req, res) => {
  const status = req.body.status === "Approved" ? "Approved" : "Rejected";
  const pool = await getPool();
  const result = await pool.request()
    .input("SetId", sql.Int, req.params.id)
    .input("Status", sql.NVarChar(20), status)
    .input("Reason", sql.NVarChar(500), req.body.reason?.trim() || null)
    .query(`UPDATE FlashcardSets SET ApprovalStatus=@Status,
      RejectionReason=CASE WHEN @Status=N'Rejected' THEN @Reason ELSE NULL END,
      IsHidden=0 OUTPUT INSERTED.* WHERE SetId=@SetId`);
  const set = result.recordset[0];
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ." });
  await createNotification(
    pool,
    set.UserId,
    status === "Approved" ? "Bộ từ đã được duyệt" : "Bộ từ chưa được duyệt",
    status === "Approved"
      ? `Bộ từ "${set.Title}" đã được công khai.`
      : `Bộ từ "${set.Title}" bị từ chối. ${req.body.reason?.trim() || ""}`,
    status === "Approved" ? "success" : "warning",
    `set-detail.html?id=${set.SetId}`
  );
  res.json(set);
}));

router.get("/reports", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`SELECT r.*,u.FullName ReporterName,s.Title SetTitle
    FROM Reports r JOIN Users u ON u.UserId=r.UserId JOIN FlashcardSets s ON s.SetId=r.SetId
    ORDER BY CASE WHEN r.Status='Pending' THEN 0 ELSE 1 END,r.CreatedAt DESC`);
  res.json(result.recordset);
}));

router.put("/reports/:id/status", asyncHandler(async (req, res) => {
  const status = req.body.status === "Resolved" ? "Resolved" : "Pending";
  const pool = await getPool();
  const result = await pool.request().input("ReportId", sql.Int, req.params.id)
    .input("Status", sql.NVarChar(20), status)
    .query("UPDATE Reports SET Status=@Status OUTPUT INSERTED.* WHERE ReportId=@ReportId");
  res.json(result.recordset[0]);
}));

module.exports = router;
