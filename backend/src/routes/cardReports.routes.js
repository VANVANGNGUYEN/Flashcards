const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { createNotification } = require("../utils/notifications");

const router = express.Router();
const reasons = ["wrong_definition","wrong_pronunciation","wrong_example","wrong_example_meaning","inappropriate_image","spam","other"];

router.post("/", auth, asyncHandler(async (req, res) => {
  if (!reasons.includes(req.body.reasonType)) return res.status(400).json({ message: "Loại báo lỗi không hợp lệ." });
  const pool = await getPool();
  const card = await pool.query("SELECT cardid,setid,term FROM flashcards WHERE cardid=$1", [req.body.cardId]);
  if (!card.rows[0]) return res.status(404).json({ message: "Không tìm thấy flashcard." });
  const result = await pool.query(`
    INSERT INTO cardreports(userid,cardid,setid,reasontype,description)
    VALUES($1,$2,$3,$4,$5)
    RETURNING cardreportid AS "CardReportId",userid AS "UserId",cardid AS "CardId",setid AS "SetId",
      reasontype AS "ReasonType",description AS "Description",status AS "Status",createdat AS "CreatedAt"`,
    [req.user.id, req.body.cardId, card.rows[0].setid, req.body.reasonType, req.body.description?.trim() || ""]);
  const admins = await pool.query("SELECT userid FROM users WHERE role='Admin' AND status='Active'");
  for (const item of admins.rows) {
    await createNotification(pool, item.userid, "Báo lỗi flashcard mới", `Từ "${card.rows[0].term}" vừa được báo lỗi.`, "warning", "admin-card-reports.html");
  }
  res.status(201).json(result.rows[0]);
}));

router.get("/admin", auth, admin, asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT cr.cardreportid AS "CardReportId",cr.userid AS "UserId",cr.cardid AS "CardId",cr.setid AS "SetId",
      cr.reasontype AS "ReasonType",cr.description AS "Description",cr.status AS "Status",cr.adminnote AS "AdminNote",
      cr.createdat AS "CreatedAt",cr.updatedat AS "UpdatedAt",f.term AS "Term",f.definition AS "Definition",
      f.example AS "Example",f.examplemeaning AS "ExampleMeaning",s.title AS "SetTitle",u.fullname AS "ReporterName"
    FROM cardreports cr JOIN flashcards f ON f.cardid=cr.cardid
    LEFT JOIN flashcardsets s ON s.setid=cr.setid
    JOIN users u ON u.userid=cr.userid
    ORDER BY CASE WHEN cr.status='Pending' THEN 0 ELSE 1 END,cr.createdat DESC`);
  res.json(result.rows);
}));

router.put("/admin/:id/status", auth, admin, asyncHandler(async (req, res) => {
  const status = ["Resolved","Rejected"].includes(req.body.status) ? req.body.status : "Pending";
  const pool = await getPool();
  const result = await pool.query(`
    UPDATE cardreports SET status=$1,adminnote=$2,updatedat=NOW()
    WHERE cardreportid=$3
    RETURNING cardreportid AS "CardReportId",userid AS "UserId",status AS "Status"`,
    [status, req.body.adminNote?.trim() || "", req.params.id]);
  if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy báo lỗi." });
  await createNotification(pool, result.rows[0].UserId, "Báo lỗi đã được xử lý", `Báo lỗi flashcard của bạn có trạng thái: ${status}.`, "info", "notifications.html");
  res.json(result.rows[0]);
}));

module.exports = router;
