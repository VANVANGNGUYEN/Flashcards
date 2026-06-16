const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get("/learning", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id).query(`
    SELECT CONVERT(char(10),d.StudyDate,23) StudyDate,
      d.NewCardsStudied NewCards,d.ReviewCardsStudied ReviewCards,d.QuizCompleted,
      (SELECT COUNT(*) FROM GameResults g
       WHERE g.UserId=@UserId AND CAST(g.PlayedAt AS date)=d.StudyDate) GameCompleted
    FROM DailyLearningStats d
    WHERE UserId=@UserId AND StudyDate>=DATEADD(DAY,-6,CAST(GETDATE() AS date))
    ORDER BY StudyDate;
    SELECT CONVERT(char(10),TakenAt,23) ActivityDate,AVG(CAST(Score AS float)) AverageScore
    FROM QuizResults WHERE UserId=@UserId AND TakenAt>=DATEADD(DAY,-6,CAST(GETDATE() AS date))
    GROUP BY CONVERT(char(10),TakenAt,23);
    SELECT CONVERT(char(10),PlayedAt,23) ActivityDate,AVG(CAST(Score AS float)) AverageScore
    FROM GameResults WHERE UserId=@UserId AND PlayedAt>=DATEADD(DAY,-6,CAST(GETDATE() AS date))
    GROUP BY CONVERT(char(10),PlayedAt,23);
    SELECT TOP 8 f.Term,f.Definition,m.WrongCount,m.CorrectCount
    FROM UserCardMemory m JOIN Flashcards f ON f.CardId=m.CardId
    WHERE m.UserId=@UserId ORDER BY m.WrongCount DESC,m.LastReviewedAt DESC;
    SELECT TOP 6 COALESCE(c.CategoryName,N'Tổng hợp') CategoryName,COUNT(*) StudyCount
    FROM StudyProgress p JOIN FlashcardSets s ON s.SetId=p.SetId
    LEFT JOIN Categories c ON c.CategoryId=s.CategoryId
    WHERE p.UserId=@UserId GROUP BY c.CategoryName ORDER BY COUNT(*) DESC;
    SELECT
      (SELECT COUNT(*) FROM StudyProgress WHERE UserId=@UserId) StudiedSets,
      (SELECT ISNULL(SUM(RememberedCards),0) FROM StudyProgress WHERE UserId=@UserId) RememberedCards,
      (SELECT ISNULL(SUM(TotalQuestions),0) FROM QuizResults WHERE UserId=@UserId) QuizQuestions,
      (SELECT ISNULL(SUM(CorrectAnswers),0) FROM QuizResults WHERE UserId=@UserId) QuizCorrect`);
  res.json({
    daily: result.recordsets[0],
    quizScores: result.recordsets[1],
    gameScores: result.recordsets[2],
    difficultCards: result.recordsets[3],
    categories: result.recordsets[4],
    summary: result.recordsets[5][0]
  });
}));

router.get("/admin", auth, admin, asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT CONVERT(char(10),d.ActivityDate,23) ActivityDate,
      (SELECT COUNT(*) FROM Users u WHERE CAST(u.CreatedAt AS date)=d.ActivityDate) NewUsers,
      (SELECT COUNT(*) FROM FlashcardSets s WHERE CAST(s.CreatedAt AS date)=d.ActivityDate) NewSets,
      (SELECT COUNT(*) FROM Flashcards f WHERE CAST(f.CreatedAt AS date)=d.ActivityDate) NewCards,
      (SELECT COUNT(*) FROM QuizResults q WHERE CAST(q.TakenAt AS date)=d.ActivityDate) Quizzes,
      (SELECT COUNT(*) FROM GameResults g WHERE CAST(g.PlayedAt AS date)=d.ActivityDate) Games
    FROM (SELECT DATEADD(DAY,-v.n,CAST(GETDATE() AS date)) ActivityDate
      FROM (VALUES(6),(5),(4),(3),(2),(1),(0))v(n))d ORDER BY d.ActivityDate;
    SELECT TOP 8 s.SetId,s.Title,u.FullName AuthorName,s.StudyCount,s.ViewCount,
      (SELECT COUNT(*) FROM Flashcards f WHERE f.SetId=s.SetId) CardCount
    FROM FlashcardSets s JOIN Users u ON u.UserId=s.UserId
    ORDER BY s.StudyCount DESC,s.ViewCount DESC;
    SELECT TOP 8 u.UserId,u.FullName,u.Email,ISNULL(p.TotalPoints,0) TotalPoints
    FROM Users u LEFT JOIN UserPoints p ON p.UserId=u.UserId ORDER BY ISNULL(p.TotalPoints,0) DESC;
    SELECT
      (SELECT COUNT(*) FROM FlashcardSets WHERE ApprovalStatus=N'Pending') PendingSets,
      (SELECT COUNT(*) FROM Reports WHERE Status=N'Pending') PendingSetReports,
      (SELECT COUNT(*) FROM CardReports WHERE Status=N'Pending') PendingCardReports,
      (SELECT COUNT(*) FROM Users) TotalUsers,
      (SELECT COUNT(*) FROM FlashcardSets) TotalSets,
      (SELECT COUNT(*) FROM Flashcards) TotalCards`);
  res.json({
    daily: result.recordsets[0],
    topSets: result.recordsets[1],
    topUsers: result.recordsets[2],
    summary: result.recordsets[3][0]
  });
}));

module.exports = router;
