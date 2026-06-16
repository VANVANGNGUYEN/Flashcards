const express = require("express");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(auth);

function range(type) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (type === "monthly" ? 29 : 6));
  return {
    type,
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10)
  };
}

async function buildReport(pool, userId, type) {
  const r = range(type);
  const result = await pool.request()
    .input("UserId", sql.Int, userId)
    .input("StartDate", sql.Date, r.start)
    .input("EndDate", sql.Date, r.end)
    .input("ReportType", sql.NVarChar(20), type)
    .query(`
      SELECT CONVERT(char(10),d.StudyDate,23) StudyDate,
        ISNULL(s.NewCardsStudied,0) NewCards,ISNULL(s.ReviewCardsStudied,0) Reviews,
        ISNULL(s.QuizCompleted,0) Quizzes,
        (SELECT COUNT(*) FROM GameResults g WHERE g.UserId=@UserId AND CAST(g.PlayedAt AS date)=d.StudyDate) Games
      FROM (SELECT DATEADD(DAY,-v.n,@EndDate) StudyDate FROM (
        VALUES(0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23),(24),(25),(26),(27),(28),(29)
      ) v(n) WHERE DATEADD(DAY,-v.n,@EndDate)>=@StartDate) d
      LEFT JOIN DailyLearningStats s ON s.UserId=@UserId AND s.StudyDate=d.StudyDate ORDER BY d.StudyDate;
      SELECT
        (SELECT ISNULL(SUM(NewCardsStudied),0) FROM DailyLearningStats WHERE UserId=@UserId AND StudyDate BETWEEN @StartDate AND @EndDate) TotalCardsStudied,
        (SELECT ISNULL(SUM(ReviewCardsStudied),0) FROM DailyLearningStats WHERE UserId=@UserId AND StudyDate BETWEEN @StartDate AND @EndDate) TotalReviews,
        (SELECT COUNT(*) FROM QuizResults WHERE UserId=@UserId AND CAST(TakenAt AS date) BETWEEN @StartDate AND @EndDate) TotalQuizzes,
        (SELECT COUNT(*) FROM GameResults WHERE UserId=@UserId AND CAST(PlayedAt AS date) BETWEEN @StartDate AND @EndDate) TotalGames,
        (SELECT ISNULL(AVG(CAST(Score AS float)),0) FROM QuizResults WHERE UserId=@UserId AND CAST(TakenAt AS date) BETWEEN @StartDate AND @EndDate) AverageQuizScore,
        (SELECT COUNT(*) FROM UserCardMemory WHERE UserId=@UserId AND IsDifficult=1) DifficultCardsCount,
        (SELECT ISNULL(MAX(CurrentStreak),0) FROM StudyStreaks WHERE UserId=@UserId) StreakDays;
      SELECT TOP 1 CONVERT(char(10),StudyDate,23) StudyDate,(NewCardsStudied+ReviewCardsStudied+QuizCompleted) Activity
      FROM DailyLearningStats WHERE UserId=@UserId AND StudyDate BETWEEN @StartDate AND @EndDate
      ORDER BY (NewCardsStudied+ReviewCardsStudied+QuizCompleted) DESC;
      SELECT TOP 1 s.SetId,s.Title,COUNT(*) ActivityCount
      FROM StudyProgress p JOIN FlashcardSets s ON s.SetId=p.SetId
      WHERE p.UserId=@UserId AND CAST(p.LastStudiedAt AS date) BETWEEN @StartDate AND @EndDate
      GROUP BY s.SetId,s.Title ORDER BY COUNT(*) DESC;
      SELECT TOP 8 f.Term,f.Definition,m.WrongCount
      FROM UserCardMemory m JOIN Flashcards f ON f.CardId=m.CardId
      WHERE m.UserId=@UserId ORDER BY m.WrongCount DESC,m.LastReviewedAt DESC;
      MERGE LearningReports t
      USING(SELECT @UserId UserId,@ReportType ReportType,@StartDate StartDate,@EndDate EndDate)s
      ON t.UserId=s.UserId AND t.ReportType=s.ReportType AND t.StartDate=s.StartDate AND t.EndDate=s.EndDate
      WHEN MATCHED THEN UPDATE SET GeneratedAt=GETDATE()
      WHEN NOT MATCHED THEN INSERT(UserId,ReportType,StartDate,EndDate) VALUES(@UserId,@ReportType,@StartDate,@EndDate);`);
  const summary = result.recordsets[1][0];
  return {
    reportType: type,
    startDate: r.start,
    endDate: r.end,
    daily: result.recordsets[0],
    summary,
    bestDay: result.recordsets[2][0] || null,
    topSet: result.recordsets[3][0] || null,
    wrongWords: result.recordsets[4],
    suggestions: [
      summary.AverageQuizScore < 80 ? "Ôn lại các từ sai nhiều và làm quiz ngắn mỗi ngày." : "Duy trì nhịp học hiện tại, bạn đang có điểm quiz ổn.",
      summary.TotalCardsStudied < (type === "monthly" ? 80 : 20) ? "Thử tạo thêm flashcard từ đoạn văn để tăng vốn từ nhanh hơn." : "Bạn đã học khá đều, hãy ưu tiên review để nhớ lâu."
    ]
  };
}

router.get("/weekly", asyncHandler(async (req, res) => {
  res.json(await buildReport(await getPool(), req.user.id, "weekly"));
}));

router.get("/monthly", asyncHandler(async (req, res) => {
  res.json(await buildReport(await getPool(), req.user.id, "monthly"));
}));

router.get("/export-pdf", asyncHandler(async (req, res) => {
  const type = req.query.type === "monthly" ? "monthly" : "weekly";
  const report = await buildReport(await getPool(), req.user.id, type);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="learning-report-${type}.pdf"`);
  const doc = new PDFDocument({ margin: 48 });
  const fontPath = path.join(process.env.WINDIR || "C:\\Windows", "Fonts", "arial.ttf");
  if (fs.existsSync(fontPath)) doc.font(fontPath);
  doc.pipe(res);
  doc.fontSize(20).text(`Báo cáo học tập ${type === "monthly" ? "tháng" : "tuần"}`);
  doc.fontSize(10).fillColor("#64748b").text(`${report.startDate} - ${report.endDate}`);
  doc.moveDown().fillColor("#0f172a").fontSize(12)
    .text(`Từ đã học: ${report.summary.TotalCardsStudied}`)
    .text(`Lượt ôn: ${report.summary.TotalReviews}`)
    .text(`Quiz: ${report.summary.TotalQuizzes}`)
    .text(`Game: ${report.summary.TotalGames}`)
    .text(`Điểm quiz TB: ${Number(report.summary.AverageQuizScore).toFixed(1)}`)
    .text(`Streak: ${report.summary.StreakDays} ngày`);
  doc.moveDown().fontSize(14).text("Gợi ý");
  report.suggestions.forEach((item) => doc.fontSize(11).text(`- ${item}`));
  doc.end();
}));

module.exports = router;
