const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get("/learning", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const daily = await pool.query(`SELECT studydate::text AS "StudyDate",newcardsstudied AS "NewCards",
    reviewcardsstudied AS "ReviewCards",quizcompleted AS "QuizCompleted"
    FROM dailylearningstats WHERE userid=$1 AND studydate>=CURRENT_DATE-INTERVAL '6 days' ORDER BY studydate`, [req.user.id]);
  const quizScores = await pool.query(`SELECT takenat::date::text AS "ActivityDate",AVG(score)::float AS "AverageScore"
    FROM quizresults WHERE userid=$1 AND takenat>=NOW()-INTERVAL '6 days' GROUP BY takenat::date`, [req.user.id]);
  const gameScores = await pool.query(`SELECT playedat::date::text AS "ActivityDate",AVG(score)::float AS "AverageScore"
    FROM gameresults WHERE userid=$1 AND playedat>=NOW()-INTERVAL '6 days' GROUP BY playedat::date`, [req.user.id]);
  const difficultCards = await pool.query(`SELECT f.term AS "Term",f.definition AS "Definition",m.wrongcount AS "WrongCount",m.correctcount AS "CorrectCount"
    FROM usercardmemory m JOIN flashcards f ON f.cardid=m.cardid WHERE m.userid=$1 ORDER BY m.wrongcount DESC LIMIT 8`, [req.user.id]);
  const categories = await pool.query(`SELECT COALESCE(c.categoryname,'Tổng hợp') AS "CategoryName",COUNT(*)::int AS "StudyCount"
    FROM studyprogress p JOIN flashcardsets s ON s.setid=p.setid LEFT JOIN categories c ON c.categoryid=s.categoryid
    WHERE p.userid=$1 GROUP BY c.categoryname ORDER BY COUNT(*) DESC LIMIT 6`, [req.user.id]);
  const summary = await pool.query(`SELECT
    (SELECT COUNT(*)::int FROM studyprogress WHERE userid=$1) AS "StudiedSets",
    COALESCE((SELECT SUM(rememberedcards)::int FROM studyprogress WHERE userid=$1),0) AS "RememberedCards",
    COALESCE((SELECT SUM(totalquestions)::int FROM quizresults WHERE userid=$1),0) AS "QuizQuestions",
    COALESCE((SELECT SUM(correctanswers)::int FROM quizresults WHERE userid=$1),0) AS "QuizCorrect"`, [req.user.id]);
  res.json({ daily: daily.rows, quizScores: quizScores.rows, gameScores: gameScores.rows, difficultCards: difficultCards.rows, categories: categories.rows, summary: summary.rows[0] });
}));

router.get("/admin", auth, admin, asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const daily = await pool.query(`
    SELECT d::date::text AS "ActivityDate",
      (SELECT COUNT(*)::int FROM users u WHERE u.createdat::date=d::date) AS "NewUsers",
      (SELECT COUNT(*)::int FROM flashcardsets s WHERE s.createdat::date=d::date) AS "NewSets",
      (SELECT COUNT(*)::int FROM flashcards f WHERE f.createdat::date=d::date) AS "NewCards",
      (SELECT COUNT(*)::int FROM quizresults q WHERE q.takenat::date=d::date) AS "Quizzes",
      (SELECT COUNT(*)::int FROM gameresults g WHERE g.playedat::date=d::date) AS "Games"
    FROM generate_series(CURRENT_DATE-INTERVAL '6 days',CURRENT_DATE,INTERVAL '1 day') d`);
  const topSets = await pool.query(`SELECT s.setid AS "SetId",s.title AS "Title",u.fullname AS "AuthorName",
    s.studycount AS "StudyCount",s.viewcount AS "ViewCount",(SELECT COUNT(*)::int FROM flashcards f WHERE f.setid=s.setid) AS "CardCount"
    FROM flashcardsets s JOIN users u ON u.userid=s.userid ORDER BY s.studycount DESC,s.viewcount DESC LIMIT 8`);
  const topUsers = await pool.query(`SELECT u.userid AS "UserId",u.fullname AS "FullName",u.email AS "Email",COALESCE(p.totalpoints,0) AS "TotalPoints"
    FROM users u LEFT JOIN userpoints p ON p.userid=u.userid ORDER BY COALESCE(p.totalpoints,0) DESC LIMIT 8`);
  const summary = await pool.query(`SELECT
    (SELECT COUNT(*)::int FROM flashcardsets WHERE approvalstatus='Pending') AS "PendingSets",
    (SELECT COUNT(*)::int FROM reports WHERE status='Pending') AS "PendingSetReports",
    (SELECT COUNT(*)::int FROM cardreports WHERE status='Pending') AS "PendingCardReports",
    (SELECT COUNT(*)::int FROM users) AS "TotalUsers",
    (SELECT COUNT(*)::int FROM flashcardsets) AS "TotalSets",
    (SELECT COUNT(*)::int FROM flashcards) AS "TotalCards"`);
  res.json({ daily: daily.rows, topSets: topSets.rows, topUsers: topUsers.rows, summary: summary.rows[0] });
}));

module.exports = router;
