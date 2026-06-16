const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { incrementDailyStats, updateStreak } = require("../services/smartLearning.service");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();

router.get("/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`SELECT cardid AS "CardId",term AS "Term",definition AS "Definition"
    FROM flashcards WHERE setid=$1 ORDER BY RANDOM()`, [req.params.setId]);
  const cards = result.rows;
  const quiz = cards.slice(0, 10).map((card) => {
    const distractors = cards.filter((item) => item.CardId !== card.CardId)
      .sort(() => Math.random() - 0.5).slice(0, 3).map((item) => item.Definition);
    return {
      cardId: card.CardId,
      term: card.Term,
      correctAnswer: card.Definition,
      options: [...distractors, card.Definition].sort(() => Math.random() - 0.5)
    };
  });
  res.json(quiz);
}));

router.post("/result", auth, asyncHandler(async (req, res) => {
  const { setId, score = 0, totalQuestions = 0, correctAnswers = 0, wrongAnswers = 0 } = req.body;
  const pool = await getPool();
  const result = await pool.query(`
    INSERT INTO quizresults(userid,setid,score,totalquestions,correctanswers,wronganswers)
    VALUES($1,$2,$3,$4,$5,$6)
    RETURNING resultid AS "ResultId",userid AS "UserId",setid AS "SetId",score AS "Score",
      totalquestions AS "TotalQuestions",correctanswers AS "CorrectAnswers",wronganswers AS "WrongAnswers",takenat AS "TakenAt"`,
    [req.user.id, setId, score, totalQuestions, correctAnswers, wrongAnswers]);
  await pool.query(`
    INSERT INTO userpoints(userid,totalpoints,quizpoints)
    VALUES($1,$2,$2)
    ON CONFLICT(userid) DO UPDATE SET totalpoints=userpoints.totalpoints+$2,quizpoints=userpoints.quizpoints+$2,updatedat=NOW()`,
    [req.user.id, score]);
  await incrementDailyStats(pool, req.user.id, { quizCompleted: 1 });
  await updateStreak(pool, req.user.id);
  await updateMission(pool, req.user.id, "complete_quiz", 1);
  await pool.query(`
    UPDATE groupassignmentprogress p SET
      status=CASE WHEN $3>=a.requiredquizscore THEN 'Completed' ELSE 'InProgress' END,
      bestquizscore=GREATEST(p.bestquizscore,$3),
      completedat=CASE WHEN $3>=a.requiredquizscore AND p.completedat IS NULL THEN NOW() ELSE p.completedat END,
      updatedat=NOW()
    FROM groupassignments a
    WHERE a.assignmentid=p.assignmentid AND p.userid=$1 AND a.setid=$2`,
    [req.user.id, setId, score]);
  await checkBadges(pool, req.user.id);
  res.status(201).json(result.rows[0]);
}));

module.exports = router;
