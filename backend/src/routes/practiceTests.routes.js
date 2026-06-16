const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

router.get("/options", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT c.CategoryId,c.CategoryName,COUNT(f.CardId) CardCount
    FROM Categories c
    JOIN FlashcardSets s ON s.CategoryId=c.CategoryId
    JOIN Flashcards f ON f.SetId=s.SetId
    WHERE s.IsPublic=1 AND s.IsHidden=0 AND s.ApprovalStatus=N'Approved'
    GROUP BY c.CategoryId,c.CategoryName
    HAVING COUNT(f.CardId)>0
    ORDER BY c.CategoryName`);
  res.json(result.recordset);
}));

router.post("/start", asyncHandler(async (req, res) => {
  const totalQuestions = Math.min(50, Math.max(5, Number(req.body.totalQuestions) || 10));
  const timeLimitMinutes = Math.min(120, Math.max(1, Number(req.body.timeLimitMinutes) || 10));
  const categoryId = Number(req.body.categoryId) || null;
  const pool = await getPool();
  const cardsResult = await pool.request()
    .input("Total", sql.Int, totalQuestions)
    .input("CategoryId", sql.Int, categoryId)
    .query(`
      SELECT TOP (@Total) f.CardId,f.Term,f.Definition
      FROM Flashcards f JOIN FlashcardSets s ON s.SetId=f.SetId
      WHERE s.IsPublic=1 AND s.IsHidden=0 AND s.ApprovalStatus=N'Approved'
        AND (@CategoryId IS NULL OR s.CategoryId=@CategoryId)
      ORDER BY NEWID()`);
  const cards = cardsResult.recordset;
  if (cards.length < 4) {
    return res.status(400).json({ message: "Cần ít nhất 4 flashcard phù hợp để tạo bài kiểm tra." });
  }
  const answersResult = await pool.request()
    .input("CategoryId", sql.Int, categoryId)
    .query(`
      SELECT DISTINCT f.Definition
      FROM Flashcards f JOIN FlashcardSets s ON s.SetId=f.SetId
      WHERE s.IsPublic=1 AND s.IsHidden=0 AND s.ApprovalStatus=N'Approved'
        AND (@CategoryId IS NULL OR s.CategoryId=@CategoryId)`);
  const answerPool = answersResult.recordset.map((row) => row.Definition);
  if (answerPool.length < 4) {
    return res.status(400).json({ message: "Cần ít nhất 4 đáp án khác nhau để tạo bài kiểm tra." });
  }
  const testResult = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .input("Title", sql.NVarChar(200), req.body.title?.trim() || "Bài kiểm tra luyện tập")
    .input("CategoryId", sql.Int, categoryId)
    .input("Total", sql.Int, cards.length)
    .input("TimeLimit", sql.Int, timeLimitMinutes)
    .query(`INSERT PracticeTests(UserId,Title,CategoryId,TotalQuestions,TimeLimitMinutes)
      OUTPUT INSERTED.* VALUES(@UserId,@Title,@CategoryId,@Total,@TimeLimit)`);
  const test = testResult.recordset[0];
  const questions = [];
  try {
    for (const card of cards) {
      const detailResult = await pool.request()
        .input("TestId", sql.Int, test.TestId)
        .input("CardId", sql.Int, card.CardId)
        .input("Question", sql.NVarChar(1000), card.Term)
        .input("Answer", sql.NVarChar(500), card.Definition)
        .query(`INSERT PracticeTestDetails(TestId,CardId,QuestionText,CorrectAnswer)
          OUTPUT INSERTED.DetailId VALUES(@TestId,@CardId,@Question,@Answer)`);
      const distractors = shuffle(answerPool.filter((value) => value !== card.Definition)).slice(0, 3);
      questions.push({
        detailId: detailResult.recordset[0].DetailId,
        cardId: card.CardId,
        question: card.Term,
        options: shuffle([...distractors, card.Definition])
      });
    }
  } catch (error) {
    await pool.request().input("TestId", sql.Int, test.TestId)
      .query("DELETE PracticeTests WHERE TestId=@TestId");
    throw error;
  }
  res.status(201).json({ ...test, questions });
}));

router.post("/:testId/submit", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const testResult = await pool.request()
    .input("TestId", sql.Int, req.params.testId)
    .input("UserId", sql.Int, req.user.id)
    .query(`SELECT * FROM PracticeTests
      WHERE TestId=@TestId AND UserId=@UserId AND CompletedAt IS NULL`);
  const test = testResult.recordset[0];
  if (!test) return res.status(404).json({ message: "Bài kiểm tra không tồn tại hoặc đã nộp." });
  const detailsResult = await pool.request().input("TestId", sql.Int, test.TestId)
    .query("SELECT * FROM PracticeTestDetails WHERE TestId=@TestId ORDER BY DetailId");
  const supplied = new Map((req.body.answers || []).map((item) => [Number(item.detailId), String(item.answer || "")]));
  let correct = 0;
  const review = [];
  for (const detail of detailsResult.recordset) {
    const userAnswer = supplied.get(detail.DetailId) || "";
    const isCorrect = userAnswer.trim().localeCompare(detail.CorrectAnswer.trim(), undefined, { sensitivity: "accent" }) === 0;
    if (isCorrect) correct += 1;
    await pool.request()
      .input("DetailId", sql.Int, detail.DetailId)
      .input("UserAnswer", sql.NVarChar(500), userAnswer)
      .input("IsCorrect", sql.Bit, isCorrect)
      .query("UPDATE PracticeTestDetails SET UserAnswer=@UserAnswer,IsCorrect=@IsCorrect WHERE DetailId=@DetailId");
    review.push({
      detailId: detail.DetailId,
      question: detail.QuestionText,
      userAnswer,
      correctAnswer: detail.CorrectAnswer,
      isCorrect
    });
  }
  const wrong = detailsResult.recordset.length - correct;
  const score = Math.round(correct * 100 / detailsResult.recordset.length);
  const timeSpentSeconds = Math.max(0, Number(req.body.timeSpentSeconds) || 0);
  await pool.request()
    .input("TestId", sql.Int, test.TestId)
    .input("Score", sql.Int, score)
    .input("Correct", sql.Int, correct)
    .input("Wrong", sql.Int, wrong)
    .input("TimeSpent", sql.Int, timeSpentSeconds)
    .input("UserId", sql.Int, req.user.id)
    .query(`
      UPDATE PracticeTests SET Score=@Score,CorrectAnswers=@Correct,WrongAnswers=@Wrong,
        TimeSpentSeconds=@TimeSpent,CompletedAt=GETDATE() WHERE TestId=@TestId;
      IF OBJECT_ID(N'UserPoints',N'U') IS NOT NULL
      MERGE UserPoints t USING(SELECT @UserId UserId)s ON t.UserId=s.UserId
      WHEN MATCHED THEN UPDATE SET QuizPoints=t.QuizPoints+@Score,
        TotalPoints=t.TotalPoints+@Score,UpdatedAt=GETDATE()
      WHEN NOT MATCHED THEN INSERT(UserId,TotalPoints,QuizPoints) VALUES(@UserId,@Score,@Score);`);
  await updateMission(pool, req.user.id, "complete_quiz", 1);
  await checkBadges(pool, req.user.id);
  res.json({ testId: test.TestId, score, correctAnswers: correct, wrongAnswers: wrong, totalQuestions: review.length, timeSpentSeconds, review });
}));

router.get("/:testId/result", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("TestId", sql.Int, req.params.testId)
    .input("UserId", sql.Int, req.user.id)
    .query(`
      SELECT * FROM PracticeTests WHERE TestId=@TestId AND UserId=@UserId AND CompletedAt IS NOT NULL;
      SELECT DetailId,QuestionText question,UserAnswer,CorrectAnswer,IsCorrect
      FROM PracticeTestDetails WHERE TestId=@TestId ORDER BY DetailId`);
  if (!result.recordsets[0][0]) return res.status(404).json({ message: "Không tìm thấy kết quả." });
  res.json({ ...result.recordsets[0][0], review: result.recordsets[1] });
}));

router.get("/history/mine", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id)
    .query(`SELECT TOP 30 * FROM PracticeTests WHERE UserId=@UserId
      ORDER BY CreatedAt DESC`);
  res.json(result.recordset);
}));

module.exports = router;
