const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateCardMemory } = require("../services/smartLearning.service");

const router = express.Router();
router.use(auth);

async function ensureGoals(pool, userId) {
  const result = await pool.query(`
    INSERT INTO learninggoals(userid) VALUES($1)
    ON CONFLICT(userid) DO NOTHING;
    SELECT goalid AS "GoalId",userid AS "UserId",dailynewcardstarget AS "DailyNewCardsTarget",
      dailyreviewtarget AS "DailyReviewTarget",dailyquiztarget AS "DailyQuizTarget",
      createdat AS "CreatedAt",updatedat AS "UpdatedAt"
    FROM learninggoals WHERE userid=$1`, [userId]);
  return result[result.length - 1]?.rows?.[0] || (await pool.query(`SELECT goalid AS "GoalId",userid AS "UserId",dailynewcardstarget AS "DailyNewCardsTarget",dailyreviewtarget AS "DailyReviewTarget",dailyquiztarget AS "DailyQuizTarget" FROM learninggoals WHERE userid=$1`, [userId])).rows[0];
}

router.get("/dashboard", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.query("INSERT INTO learninggoals(userid) VALUES($1) ON CONFLICT(userid) DO NOTHING", [req.user.id]);
  const result = await pool.query(`
    SELECT g.dailynewcardstarget AS "DailyNewCardsTarget",g.dailyreviewtarget AS "DailyReviewTarget",g.dailyquiztarget AS "DailyQuizTarget",
      COALESCE(ds.newcardsstudied,0) AS "NewCardsStudied",COALESCE(ds.reviewcardsstudied,0) AS "ReviewCardsStudied",
      COALESCE(ds.quizcompleted,0) AS "QuizCompleted",
      COALESCE(st.currentstreak,0) AS "CurrentStreak",COALESCE(st.longeststreak,0) AS "LongestStreak",
      (SELECT COUNT(*)::int FROM usercardmemory WHERE userid=$1 AND (isdifficult=true OR wrongcount>=2)) AS "difficultCardsCount",
      (SELECT COUNT(*)::int FROM usercardmemory WHERE userid=$1 AND nextreviewat<=NOW()) AS "dueReviewCardsCount",
      (SELECT COUNT(*)::int FROM usercardmemory WHERE userid=$1 AND rememberlevel>=3) AS "totalRememberedCards"
    FROM learninggoals g
    LEFT JOIN dailylearningstats ds ON ds.userid=g.userid AND ds.studydate=CURRENT_DATE
    LEFT JOIN studystreaks st ON st.userid=g.userid
    WHERE g.userid=$1`, [req.user.id]);
  res.json(result.rows[0]);
}));

router.get("/difficult-cards", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT f.cardid AS "CardId",f.setid AS "SetId",s.title AS "SetTitle",f.term AS "Term",f.definition AS "Definition",
      f.example AS "Example",f.examplemeaning AS "ExampleMeaning",m.wrongcount AS "WrongCount",
      m.correctcount AS "CorrectCount",m.rememberlevel AS "RememberLevel",m.lastreviewedat AS "LastReviewedAt"
    FROM usercardmemory m JOIN flashcards f ON f.cardid=m.cardid JOIN flashcardsets s ON s.setid=f.setid
    WHERE m.userid=$1 AND (m.isdifficult=true OR m.wrongcount>=2)
    ORDER BY m.wrongcount DESC,m.lastreviewedat DESC`, [req.user.id]);
  res.json(result.rows);
}));

router.get("/review-today", asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const pool = await getPool();
  const result = await pool.query(`
    SELECT f.cardid AS "CardId",f.setid AS "SetId",s.title AS "SetTitle",f.term AS "Term",f.definition AS "Definition",
      f.example AS "Example",f.examplemeaning AS "ExampleMeaning",f.pronunciation AS "Pronunciation",
      f.partofspeech AS "PartOfSpeech",f.imageurl AS "ImageUrl",m.rememberlevel AS "RememberLevel",
      m.wrongcount AS "WrongCount",m.nextreviewat AS "NextReviewAt"
    FROM usercardmemory m JOIN flashcards f ON f.cardid=m.cardid JOIN flashcardsets s ON s.setid=f.setid
    WHERE m.userid=$1 AND (m.nextreviewat<=NOW() OR m.isdifficult=true OR m.rememberlevel<=2)
    ORDER BY m.nextreviewat NULLS FIRST,m.wrongcount DESC LIMIT $2`, [req.user.id, limit]);
  res.json(result.rows);
}));

router.post("/review-result", asyncHandler(async (req, res) => {
  const remembered = req.body.result === "remembered";
  const rememberLevel = Number(req.body.rememberLevel ?? (remembered ? 3 : 1));
  const pool = await getPool();
  await updateCardMemory(pool, req.user.id, req.body.cardId, remembered, rememberLevel);
  res.json({ message: "Đã cập nhật kết quả ôn tập." });
}));

router.get("/goals", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.query("INSERT INTO learninggoals(userid) VALUES($1) ON CONFLICT(userid) DO NOTHING", [req.user.id]);
  const result = await pool.query(`SELECT goalid AS "GoalId",userid AS "UserId",dailynewcardstarget AS "DailyNewCardsTarget",
    dailyreviewtarget AS "DailyReviewTarget",dailyquiztarget AS "DailyQuizTarget" FROM learninggoals WHERE userid=$1`, [req.user.id]);
  res.json(result.rows[0]);
}));

router.put("/goals", asyncHandler(async (req, res) => {
  const values = [req.body.dailyNewCardsTarget || 10, req.body.dailyReviewTarget || 20, req.body.dailyQuizTarget || 1];
  const pool = await getPool();
  await pool.query("INSERT INTO learninggoals(userid) VALUES($1) ON CONFLICT(userid) DO NOTHING", [req.user.id]);
  const result = await pool.query(`
    UPDATE learninggoals SET dailynewcardstarget=$1,dailyreviewtarget=$2,dailyquiztarget=$3,updatedat=NOW()
    WHERE userid=$4 RETURNING goalid AS "GoalId",userid AS "UserId",dailynewcardstarget AS "DailyNewCardsTarget",
      dailyreviewtarget AS "DailyReviewTarget",dailyquiztarget AS "DailyQuizTarget"`,
    [...values, req.user.id]);
  res.json(result.rows[0]);
}));

module.exports = router;
