const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

const shuffle = (items) => [...items].sort(() => Math.random() - 0.5);

router.get("/options", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT c.categoryid AS "CategoryId",c.categoryname AS "CategoryName",COUNT(f.cardid)::int AS "CardCount"
    FROM categories c JOIN flashcardsets s ON s.categoryid=c.categoryid JOIN flashcards f ON f.setid=s.setid
    WHERE s.ispublic=true AND s.ishidden=false AND s.approvalstatus='Approved'
    GROUP BY c.categoryid,c.categoryname HAVING COUNT(f.cardid)>0 ORDER BY c.categoryname`);
  res.json(result.rows);
}));

router.post("/start", asyncHandler(async (req, res) => {
  const totalQuestions = Math.min(50, Math.max(5, Number(req.body.totalQuestions) || 10));
  const timeLimitMinutes = Math.min(120, Math.max(1, Number(req.body.timeLimitMinutes) || 10));
  const categoryId = Number(req.body.categoryId) || null;
  const pool = await getPool();
  const cards = await pool.query(`
    SELECT f.cardid AS "CardId",f.term AS "Term",f.definition AS "Definition"
    FROM flashcards f JOIN flashcardsets s ON s.setid=f.setid
    WHERE s.ispublic=true AND s.ishidden=false AND s.approvalstatus='Approved'
      AND ($2::int IS NULL OR s.categoryid=$2)
    ORDER BY RANDOM() LIMIT $1`, [totalQuestions, categoryId]);
  if (cards.rows.length < 4) return res.status(400).json({ message: "Cần ít nhất 4 flashcard phù hợp để tạo bài kiểm tra." });
  const answerPool = (await pool.query(`
    SELECT DISTINCT f.definition AS "Definition"
    FROM flashcards f JOIN flashcardsets s ON s.setid=f.setid
    WHERE s.ispublic=true AND s.ishidden=false AND s.approvalstatus='Approved'
      AND ($1::int IS NULL OR s.categoryid=$1)`, [categoryId])).rows.map((r) => r.Definition);
  if (answerPool.length < 4) return res.status(400).json({ message: "Cần ít nhất 4 đáp án khác nhau để tạo bài kiểm tra." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const test = await client.query(`
      INSERT INTO practicetests(userid,title,categoryid,totalquestions,timelimitminutes)
      VALUES($1,$2,$3,$4,$5)
      RETURNING testid AS "TestId",userid AS "UserId",title AS "Title",categoryid AS "CategoryId",
        totalquestions AS "TotalQuestions",timelimitminutes AS "TimeLimitMinutes"`,
      [req.user.id, req.body.title?.trim() || "Bài kiểm tra luyện tập", categoryId, cards.rows.length, timeLimitMinutes]);
    const questions = [];
    for (const card of cards.rows) {
      const detail = await client.query(`
        INSERT INTO practicetestdetails(testid,cardid,questiontext,correctanswer)
        VALUES($1,$2,$3,$4) RETURNING detailid AS "DetailId"`,
        [test.rows[0].TestId, card.CardId, card.Term, card.Definition]);
      const distractors = shuffle(answerPool.filter((value) => value !== card.Definition)).slice(0, 3);
      questions.push({ detailId: detail.rows[0].DetailId, cardId: card.CardId, question: card.Term, options: shuffle([...distractors, card.Definition]) });
    }
    await client.query("COMMIT");
    res.status(201).json({ ...test.rows[0], questions });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

router.post("/:testId/submit", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const test = await pool.query("SELECT * FROM practicetests WHERE testid=$1 AND userid=$2 AND completedat IS NULL", [req.params.testId, req.user.id]);
  if (!test.rows[0]) return res.status(404).json({ message: "Bài kiểm tra không tồn tại hoặc đã nộp." });
  const details = await pool.query("SELECT * FROM practicetestdetails WHERE testid=$1 ORDER BY detailid", [req.params.testId]);
  const supplied = new Map((req.body.answers || []).map((item) => [Number(item.detailId), String(item.answer || "")]));
  let correct = 0;
  const review = [];
  for (const detail of details.rows) {
    const userAnswer = supplied.get(detail.detailid) || "";
    const isCorrect = userAnswer.trim().localeCompare(detail.correctanswer.trim(), undefined, { sensitivity: "accent" }) === 0;
    if (isCorrect) correct += 1;
    await pool.query("UPDATE practicetestdetails SET useranswer=$1,iscorrect=$2 WHERE detailid=$3", [userAnswer, isCorrect, detail.detailid]);
    review.push({ detailId: detail.detailid, question: detail.questiontext, userAnswer, correctAnswer: detail.correctanswer, isCorrect });
  }
  const wrong = details.rows.length - correct;
  const score = Math.round(correct * 100 / details.rows.length);
  const timeSpentSeconds = Math.max(0, Number(req.body.timeSpentSeconds) || 0);
  await pool.query(`
    UPDATE practicetests SET score=$1,correctanswers=$2,wronganswers=$3,timespentseconds=$4,completedat=NOW()
    WHERE testid=$5`, [score, correct, wrong, timeSpentSeconds, req.params.testId]);
  await pool.query(`INSERT INTO userpoints(userid,totalpoints,quizpoints) VALUES($1,$2,$2)
    ON CONFLICT(userid) DO UPDATE SET totalpoints=userpoints.totalpoints+$2,quizpoints=userpoints.quizpoints+$2,updatedat=NOW()`, [req.user.id, score]);
  await updateMission(pool, req.user.id, "complete_quiz", 1);
  await checkBadges(pool, req.user.id);
  res.json({ testId: Number(req.params.testId), score, correctAnswers: correct, wrongAnswers: wrong, totalQuestions: review.length, timeSpentSeconds, review });
}));

router.get("/:testId/result", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const test = await pool.query(`SELECT testid AS "TestId",score AS "Score",correctanswers AS "CorrectAnswers",
    wronganswers AS "WrongAnswers",totalquestions AS "TotalQuestions",timespentseconds AS "TimeSpentSeconds"
    FROM practicetests WHERE testid=$1 AND userid=$2 AND completedat IS NOT NULL`, [req.params.testId, req.user.id]);
  if (!test.rows[0]) return res.status(404).json({ message: "Không tìm thấy kết quả." });
  const review = await pool.query(`SELECT detailid AS "DetailId",questiontext AS "question",useranswer AS "UserAnswer",
    correctanswer AS "CorrectAnswer",iscorrect AS "IsCorrect" FROM practicetestdetails WHERE testid=$1 ORDER BY detailid`, [req.params.testId]);
  res.json({ ...test.rows[0], review: review.rows });
}));

router.get("/history/mine", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`SELECT testid AS "TestId",title AS "Title",score AS "Score",totalquestions AS "TotalQuestions",
    correctanswers AS "CorrectAnswers",wronganswers AS "WrongAnswers",createdat AS "CreatedAt",completedat AS "CompletedAt"
    FROM practicetests WHERE userid=$1 ORDER BY createdat DESC LIMIT 30`, [req.user.id]);
  res.json(result.rows);
}));

module.exports = router;
