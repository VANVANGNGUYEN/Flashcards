const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateStreak, incrementDailyStats, recordReviewResult } = require("../services/smartLearning.service");

const router = express.Router();
router.use(auth);

async function ensureGoals(pool, userId) {
  const result = await pool.request().input("UserId", sql.Int, userId).query(`
    IF NOT EXISTS(SELECT 1 FROM LearningGoals WHERE UserId=@UserId)
      INSERT INTO LearningGoals(UserId) VALUES(@UserId);
    SELECT * FROM LearningGoals WHERE UserId=@UserId;
  `);
  return result.recordset[0];
}

router.get("/dashboard", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await ensureGoals(pool, req.user.id);
  const result = await pool.request().input("UserId", sql.Int, req.user.id).query(`
    SELECT
      ISNULL(st.CurrentStreak,0) currentStreak,
      ISNULL(st.LongestStreak,0) longestStreak,
      ISNULL(ds.NewCardsStudied,0) todayNewCardsStudied,
      ISNULL(ds.ReviewCardsStudied,0) todayReviewCardsStudied,
      ISNULL(ds.QuizCompleted,0) todayQuizCompleted,
      goals.DailyNewCardsTarget dailyNewCardsTarget,
      goals.DailyReviewTarget dailyReviewTarget,
      goals.DailyQuizTarget dailyQuizTarget,
      (SELECT COUNT(*) FROM UserCardMemory WHERE UserId=@UserId AND (IsDifficult=1 OR WrongCount>=2)) difficultCardsCount,
      (SELECT COUNT(*) FROM UserCardMemory WHERE UserId=@UserId AND NextReviewAt<=GETDATE()) dueReviewCardsCount,
      (SELECT COUNT(*) FROM UserCardMemory WHERE UserId=@UserId AND RememberLevel>=3) totalRememberedCards
    FROM LearningGoals goals
    LEFT JOIN StudyStreaks st ON st.UserId=goals.UserId
    LEFT JOIN DailyLearningStats ds ON ds.UserId=goals.UserId AND ds.StudyDate=CAST(GETDATE() AS DATE)
    WHERE goals.UserId=@UserId;
  `);
  res.json(result.recordset[0]);
}));

router.get("/difficult-cards", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id).query(`
    SELECT f.CardId,f.SetId,s.Title SetTitle,f.Term,f.Definition,f.Example,f.Pronunciation,
      f.PartOfSpeech,f.ImageUrl,m.RememberLevel,m.CorrectCount,m.WrongCount,m.LastReviewedAt,m.NextReviewAt
    FROM UserCardMemory m
    JOIN Flashcards f ON f.CardId=m.CardId
    JOIN FlashcardSets s ON s.SetId=f.SetId
    WHERE m.UserId=@UserId AND (m.IsDifficult=1 OR m.WrongCount>=2)
    ORDER BY m.WrongCount DESC,CASE WHEN m.LastReviewedAt IS NULL THEN 0 ELSE 1 END,m.LastReviewedAt ASC;
  `);
  res.json(result.recordset);
}));

router.get("/review-today", asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const pool = await getPool();
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id).input("Limit", sql.Int, limit)
    .query(`
      SELECT TOP (@Limit) f.CardId,f.SetId,s.Title SetTitle,f.Term,f.Definition,f.Example,
        f.Pronunciation,f.PartOfSpeech,f.ImageUrl,m.RememberLevel,m.CorrectCount,m.WrongCount,
        m.IsDifficult,m.LastReviewedAt,m.NextReviewAt
      FROM UserCardMemory m
      JOIN Flashcards f ON f.CardId=m.CardId
      JOIN FlashcardSets s ON s.SetId=f.SetId
      WHERE m.UserId=@UserId AND (m.NextReviewAt<=GETDATE() OR m.IsDifficult=1 OR m.RememberLevel<=2)
      ORDER BY m.IsDifficult DESC,m.WrongCount DESC,
        CASE WHEN m.NextReviewAt IS NULL THEN 1 ELSE 0 END,m.NextReviewAt ASC;
    `);
  res.json(result.recordset);
}));

router.post("/review-result", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const data = await recordReviewResult(pool, req.user.id, req.body);
  res.json(data);
}));

router.post("/streak/update", asyncHandler(async (req, res) => {
  const pool = await getPool();
  res.json(await updateStreak(pool, req.user.id));
}));

router.get("/goals", asyncHandler(async (req, res) => {
  const pool = await getPool();
  res.json(await ensureGoals(pool, req.user.id));
}));

router.put("/goals", asyncHandler(async (req, res) => {
  const values = ["dailyNewCardsTarget", "dailyReviewTarget", "dailyQuizTarget"]
    .map((key) => Number(req.body[key]));
  if (values.some((value) => !Number.isInteger(value) || value < 0 || value > 500)) {
    return res.status(400).json({ message: "Mục tiêu phải là số nguyên từ 0 đến 500." });
  }
  const pool = await getPool();
  await ensureGoals(pool, req.user.id);
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .input("NewTarget", sql.Int, values[0]).input("ReviewTarget", sql.Int, values[1])
    .input("QuizTarget", sql.Int, values[2])
    .query(`
      UPDATE LearningGoals SET DailyNewCardsTarget=@NewTarget,DailyReviewTarget=@ReviewTarget,
        DailyQuizTarget=@QuizTarget,UpdatedAt=GETDATE()
      OUTPUT INSERTED.* WHERE UserId=@UserId;
    `);
  res.json(result.recordset[0]);
}));

router.post("/stats/today", asyncHandler(async (req, res) => {
  const keys = ["newCardsStudied", "reviewCardsStudied", "quizCompleted", "rememberedCards", "difficultCards"];
  const changes = {};
  for (const key of keys) {
    const value = Number(req.body[key] || 0);
    if (!Number.isInteger(value) || value < 0 || value > 500) {
      return res.status(400).json({ message: "Thống kê cập nhật phải là số nguyên từ 0 đến 500." });
    }
    changes[key] = value;
  }
  const pool = await getPool();
  const stats = await incrementDailyStats(pool, req.user.id, changes);
  const streak = Object.values(changes).some(Boolean) ? await updateStreak(pool, req.user.id) : null;
  res.json({ stats, streak });
}));

module.exports = router;
