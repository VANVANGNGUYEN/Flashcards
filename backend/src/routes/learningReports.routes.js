const express = require("express");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(auth);

function range(type) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (type === "monthly" ? 29 : 6));
  return { type, start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

async function buildReport(pool, userId, type) {
  const r = range(type);
  const daily = await pool.query(`
    SELECT d::date::text AS "StudyDate",
      COALESCE(s.newcardsstudied,0) AS "NewCards",
      COALESCE(s.reviewcardsstudied,0) AS "Reviews",
      COALESCE(s.quizcompleted,0) AS "Quizzes",
      (SELECT COUNT(*)::int FROM gameresults g WHERE g.userid=$1 AND g.playedat::date=d::date) AS "Games"
    FROM generate_series($2::date,$3::date,INTERVAL '1 day') d
    LEFT JOIN dailylearningstats s ON s.userid=$1 AND s.studydate=d::date
    ORDER BY d`, [userId, r.start, r.end]);
  const summary = await pool.query(`SELECT
    COALESCE((SELECT SUM(newcardsstudied)::int FROM dailylearningstats WHERE userid=$1 AND studydate BETWEEN $2 AND $3),0) AS "TotalCardsStudied",
    COALESCE((SELECT SUM(reviewcardsstudied)::int FROM dailylearningstats WHERE userid=$1 AND studydate BETWEEN $2 AND $3),0) AS "TotalReviews",
    (SELECT COUNT(*)::int FROM quizresults WHERE userid=$1 AND takenat::date BETWEEN $2 AND $3) AS "TotalQuizzes",
    (SELECT COUNT(*)::int FROM gameresults WHERE userid=$1 AND playedat::date BETWEEN $2 AND $3) AS "TotalGames",
    COALESCE((SELECT AVG(score)::float FROM quizresults WHERE userid=$1 AND takenat::date BETWEEN $2 AND $3),0) AS "AverageQuizScore",
    (SELECT COUNT(*)::int FROM usercardmemory WHERE userid=$1 AND isdifficult=true) AS "DifficultCardsCount",
    COALESCE((SELECT MAX(currentstreak) FROM studystreaks WHERE userid=$1),0) AS "StreakDays"`, [userId, r.start, r.end]);
  const bestDay = await pool.query(`SELECT studydate::text AS "StudyDate",(newcardsstudied+reviewcardsstudied+quizcompleted) AS "Activity"
    FROM dailylearningstats WHERE userid=$1 AND studydate BETWEEN $2 AND $3 ORDER BY "Activity" DESC LIMIT 1`, [userId, r.start, r.end]);
  const topSet = await pool.query(`SELECT s.setid AS "SetId",s.title AS "Title",COUNT(*)::int AS "ActivityCount"
    FROM studyprogress p JOIN flashcardsets s ON s.setid=p.setid
    WHERE p.userid=$1 AND p.laststudiedat::date BETWEEN $2 AND $3
    GROUP BY s.setid,s.title ORDER BY COUNT(*) DESC LIMIT 1`, [userId, r.start, r.end]);
  const wrongWords = await pool.query(`SELECT f.term AS "Term",f.definition AS "Definition",m.wrongcount AS "WrongCount"
    FROM usercardmemory m JOIN flashcards f ON f.cardid=m.cardid WHERE m.userid=$1 ORDER BY m.wrongcount DESC LIMIT 8`, [userId]);
  await pool.query(`INSERT INTO learningreports(userid,reporttype,startdate,enddate,totalcardsstudied,totalreviews,totalquizzes,totalgames,averagequizscore,difficultcardscount,streakdays)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    ON CONFLICT(userid,reporttype,startdate,enddate) DO UPDATE SET generatedat=NOW()`,
    [userId, type, r.start, r.end, summary.rows[0].TotalCardsStudied, summary.rows[0].TotalReviews, summary.rows[0].TotalQuizzes, summary.rows[0].TotalGames, summary.rows[0].AverageQuizScore, summary.rows[0].DifficultCardsCount, summary.rows[0].StreakDays]);
  const s = summary.rows[0];
  return {
    reportType: type,
    startDate: r.start,
    endDate: r.end,
    daily: daily.rows,
    summary: s,
    bestDay: bestDay.rows[0] || null,
    topSet: topSet.rows[0] || null,
    wrongWords: wrongWords.rows,
    suggestions: [
      s.AverageQuizScore < 80 ? "Ôn lại các từ sai nhiều và làm quiz ngắn mỗi ngày." : "Duy trì nhịp học hiện tại, bạn đang có điểm quiz ổn.",
      s.TotalCardsStudied < (type === "monthly" ? 80 : 20) ? "Thử tạo thêm flashcard từ đoạn văn để tăng vốn từ nhanh hơn." : "Bạn đã học khá đều, hãy ưu tiên review để nhớ lâu."
    ]
  };
}

router.get("/weekly", asyncHandler(async (req, res) => res.json(await buildReport(await getPool(), req.user.id, "weekly"))));
router.get("/monthly", asyncHandler(async (req, res) => res.json(await buildReport(await getPool(), req.user.id, "monthly"))));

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
