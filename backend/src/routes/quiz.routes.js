const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { incrementDailyStats, updateStreak } = require("../services/smartLearning.service");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();

router.get("/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("SetId", sql.Int, req.params.setId)
    .query("SELECT CardId,Term,Definition FROM Flashcards WHERE SetId=@SetId ORDER BY NEWID()");
  const cards = result.recordset;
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
  const { setId, score, totalQuestions, correctAnswers, wrongAnswers } = req.body;
  const pool = await getPool();
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id).input("SetId", sql.Int, setId)
    .input("Score", sql.Int, score || 0).input("TotalQuestions", sql.Int, totalQuestions || 0)
    .input("CorrectAnswers", sql.Int, correctAnswers || 0).input("WrongAnswers", sql.Int, wrongAnswers || 0)
    .query(`
      INSERT INTO QuizResults(UserId,SetId,Score,TotalQuestions,CorrectAnswers,WrongAnswers)
      OUTPUT INSERTED.* VALUES(@UserId,@SetId,@Score,@TotalQuestions,@CorrectAnswers,@WrongAnswers);
      IF OBJECT_ID(N'UserPoints',N'U') IS NOT NULL
      BEGIN
        MERGE UserPoints AS target
        USING (SELECT @UserId UserId) AS source ON target.UserId=source.UserId
        WHEN MATCHED THEN UPDATE SET
          QuizPoints=target.QuizPoints+@Score,
          TotalPoints=target.TotalPoints+@Score,
          UpdatedAt=GETDATE()
        WHEN NOT MATCHED THEN INSERT(UserId,TotalPoints,QuizPoints)
          VALUES(@UserId,@Score,@Score);
      END
    `);
  await incrementDailyStats(pool, req.user.id, { quizCompleted: 1 });
  await updateStreak(pool, req.user.id);
  await updateMission(pool, req.user.id, "complete_quiz", 1);
  await pool.request().input("UserId", sql.Int, req.user.id).input("SetId", sql.Int, setId).input("Score", sql.Int, score || 0)
    .query(`UPDATE p SET Status=CASE WHEN @Score>=a.RequiredQuizScore THEN N'Completed' ELSE N'InProgress' END,
      BestQuizScore=CASE WHEN @Score>p.BestQuizScore THEN @Score ELSE p.BestQuizScore END,
      CompletedAt=CASE WHEN @Score>=a.RequiredQuizScore AND p.CompletedAt IS NULL THEN GETDATE() ELSE p.CompletedAt END,
      UpdatedAt=GETDATE()
      FROM GroupAssignmentProgress p JOIN GroupAssignments a ON a.AssignmentId=p.AssignmentId
      WHERE p.UserId=@UserId AND a.SetId=@SetId`);
  await checkBadges(pool, req.user.id);
  res.status(201).json(result.recordset[0]);
}));

module.exports = router;
