const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
const fallbackImage = "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=600&q=80";

function optionalViewer(req) {
  const jwt = require("jsonwebtoken");
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET || "flashcard_secret_key");
    return { id: user.id, isAdmin: user.role === "Admin" };
  } catch {
    return { id: 0, isAdmin: false };
  }
}

async function ownsSet(pool, setId, userId) {
  const result = await pool.request().input("SetId", sql.Int, setId).input("UserId", sql.Int, userId)
    .query("SELECT SetId FROM FlashcardSets WHERE SetId=@SetId AND UserId=@UserId");
  return Boolean(result.recordset[0]);
}

router.get("/sets/:setId/cards", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const viewer = optionalViewer(req);
  const result = await pool.request().input("SetId", sql.Int, req.params.setId)
    .input("ViewerId", sql.Int, viewer.id)
    .input("IsAdmin", sql.Bit, viewer.isAdmin)
    .query(`
      SELECT f.* FROM Flashcards f JOIN FlashcardSets s ON s.SetId=f.SetId
      WHERE f.SetId=@SetId AND
        (s.UserId=@ViewerId OR @IsAdmin=1 OR
         (s.IsPublic=1 AND s.IsHidden=0 AND s.ApprovalStatus=N'Approved'))
      ORDER BY f.CardId
    `);
  res.json(result.recordset);
}));

router.post("/sets/:setId/cards", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  if (!(await ownsSet(pool, req.params.setId, req.user.id))) {
    return res.status(403).json({ message: "Bạn không có quyền thêm từ vào bộ này." });
  }
  const {
    term, definition, example, pronunciation, partOfSpeech, imageUrl
  } = req.body;
  const exampleMeaning = req.body.exampleMeaning ?? req.body.ExampleMeaning;
  if (!term?.trim() || !definition?.trim()) return res.status(400).json({ message: "Từ và định nghĩa là bắt buộc." });
  const result = await pool.request()
    .input("SetId", sql.Int, req.params.setId)
    .input("Term", sql.NVarChar(200), term.trim())
    .input("Definition", sql.NVarChar(500), definition.trim())
    .input("Example", sql.NVarChar(1000), example?.trim() || "")
    .input("ExampleMeaning", sql.NVarChar(1000), exampleMeaning?.trim() || "")
    .input("Pronunciation", sql.NVarChar(100), pronunciation?.trim() || "")
    .input("PartOfSpeech", sql.NVarChar(50), partOfSpeech?.trim() || "")
    .input("ImageUrl", sql.NVarChar(500), imageUrl?.trim() || fallbackImage)
    .query(`INSERT INTO Flashcards (
        SetId,Term,Definition,Example,ExampleMeaning,Pronunciation,PartOfSpeech,ImageUrl
      )
      OUTPUT INSERTED.* VALUES (
        @SetId,@Term,@Definition,@Example,@ExampleMeaning,@Pronunciation,@PartOfSpeech,@ImageUrl
      )`);
  await updateMission(pool, req.user.id, "create_cards", 1);
  await checkBadges(pool, req.user.id);
  res.status(201).json(result.recordset[0]);
}));

router.put("/cards/:cardId", auth, asyncHandler(async (req, res) => {
  const {
    term, definition, example, pronunciation, partOfSpeech, imageUrl
  } = req.body;
  const exampleMeaning = req.body.exampleMeaning ?? req.body.ExampleMeaning;
  const pool = await getPool();
  const result = await pool.request()
    .input("CardId", sql.Int, req.params.cardId).input("UserId", sql.Int, req.user.id)
    .input("Term", sql.NVarChar(200), term?.trim()).input("Definition", sql.NVarChar(500), definition?.trim())
    .input("Example", sql.NVarChar(1000), example?.trim() || "")
    .input("ExampleMeaning", sql.NVarChar(1000), exampleMeaning?.trim() || "")
    .input("Pronunciation", sql.NVarChar(100), pronunciation?.trim() || "")
    .input("PartOfSpeech", sql.NVarChar(50), partOfSpeech?.trim() || "")
    .input("ImageUrl", sql.NVarChar(500), imageUrl?.trim() || fallbackImage)
    .query(`UPDATE f SET Term=@Term,Definition=@Definition,Example=@Example,
      ExampleMeaning=@ExampleMeaning,Pronunciation=@Pronunciation,
      PartOfSpeech=@PartOfSpeech,ImageUrl=@ImageUrl OUTPUT INSERTED.*
      FROM Flashcards f JOIN FlashcardSets s ON s.SetId=f.SetId
      WHERE f.CardId=@CardId AND s.UserId=@UserId`);
  if (!result.recordset[0]) return res.status(404).json({ message: "Không tìm thấy từ hoặc bạn không có quyền sửa." });
  res.json(result.recordset[0]);
}));

router.delete("/cards/:cardId", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("CardId", sql.Int, req.params.cardId).input("UserId", sql.Int, req.user.id)
    .query(`DELETE f FROM Flashcards f JOIN FlashcardSets s ON s.SetId=f.SetId
      WHERE f.CardId=@CardId AND s.UserId=@UserId`);
  if (!result.rowsAffected[0]) return res.status(404).json({ message: "Không tìm thấy từ hoặc bạn không có quyền xóa." });
  res.json({ message: "Đã xóa từ." });
}));

module.exports = router;
