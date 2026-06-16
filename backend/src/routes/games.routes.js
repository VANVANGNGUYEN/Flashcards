const express = require("express");
const jwt = require("jsonwebtoken");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();

function optionalViewer(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET || "flashcard_secret_key");
    return { id: user.id, isAdmin: user.role === "Admin" };
  } catch {
    return { id: 0, isAdmin: false };
  }
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createBlankSentence(example, term) {
  const pattern = new RegExp(escapeRegex(term), "i");
  return pattern.test(example)
    ? example.replace(pattern, "______")
    : `${example} (Từ cần điền: ______)`;
}

async function getGameCards(req, res, requireExample) {
  const pool = await getPool();
  const setId = Number(req.params.setId);
  if (!Number.isInteger(setId) || setId <= 0) {
    return res.status(400).json({ message: "SetId không hợp lệ." });
  }

  const setResult = await pool.request()
    .input("SetId", sql.Int, setId)
    .input("ViewerId", sql.Int, optionalViewer(req).id)
    .query(`
      SELECT SetId,Title FROM FlashcardSets
      WHERE SetId=@SetId AND
        (UserId=@ViewerId OR (IsPublic=1 AND IsHidden=0 AND ApprovalStatus=N'Approved'))
    `);
  const set = setResult.recordset[0];
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền truy cập." });

  const cards = await pool.request()
    .input("SetId", sql.Int, setId)
    .query(`
      SELECT TOP (10) CardId,Term,Definition${requireExample
        ? ",Example,COALESCE(NULLIF(LTRIM(RTRIM(ExampleMeaning)),N''),N'Chưa có nghĩa tiếng Việt cho câu này.') AS ExampleMeaning"
        : ""}
      FROM Flashcards
      WHERE SetId=@SetId
        AND NULLIF(LTRIM(RTRIM(Term)),N'') IS NOT NULL
        AND NULLIF(LTRIM(RTRIM(Definition)),N'') IS NOT NULL
        ${requireExample ? "AND NULLIF(LTRIM(RTRIM(Example)),N'') IS NOT NULL" : ""}
      ORDER BY NEWID()
    `);

  return res.json({
    setId: set.SetId,
    setTitle: set.Title,
    gameType: requireExample ? "sentence_order" : "matching",
    questions: cards.recordset.map((card) => ({
      cardId: card.CardId,
      term: card.Term,
      definition: card.Definition,
      ...(requireExample ? {
        example: card.Example,
        exampleMeaning: card.ExampleMeaning?.trim()
          || "Chưa có nghĩa tiếng Việt cho câu này."
      } : {})
    }))
  });
}

router.get("/matching/:setId", asyncHandler((req, res) => getGameCards(req, res, false)));
router.get("/sentence-order/:setId", asyncHandler((req, res) => getGameCards(req, res, true)));

router.get("/fill-blank/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const setId = Number(req.params.setId);
  if (!Number.isInteger(setId) || setId <= 0) {
    return res.status(400).json({ message: "SetId không hợp lệ." });
  }
  const setResult = await pool.request()
    .input("SetId", sql.Int, setId)
    .input("ViewerId", sql.Int, optionalViewer(req).id)
    .query(`
      SELECT SetId,Title FROM FlashcardSets
      WHERE SetId=@SetId AND
        (UserId=@ViewerId OR (IsPublic=1 AND IsHidden=0 AND ApprovalStatus=N'Approved'))
    `);
  const set = setResult.recordset[0];
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền truy cập." });
  const cards = await pool.request()
    .input("SetId", sql.Int, setId)
    .query(`
      SELECT TOP (10) CardId,Term,Definition,Example,
        COALESCE(NULLIF(LTRIM(RTRIM(ExampleMeaning)),N''),N'Chưa có nghĩa tiếng Việt cho câu này.') ExampleMeaning
      FROM Flashcards
      WHERE SetId=@SetId
        AND NULLIF(LTRIM(RTRIM(Term)),N'') IS NOT NULL
        AND NULLIF(LTRIM(RTRIM(Example)),N'') IS NOT NULL
      ORDER BY NEWID()
    `);
  res.json({
    setId: set.SetId,
    setTitle: set.Title,
    gameType: "fill_blank",
    questions: cards.recordset.map((card) => ({
      cardId: card.CardId,
      term: card.Term,
      definition: card.Definition,
      example: card.Example,
      exampleMeaning: card.ExampleMeaning,
      blankSentence: createBlankSentence(card.Example, card.Term)
    }))
  });
}));

router.get("/listening-typing/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const setId = Number(req.params.setId);
  if (!Number.isInteger(setId) || setId <= 0) {
    return res.status(400).json({ message: "SetId không hợp lệ." });
  }
  const setResult = await pool.request()
    .input("SetId", sql.Int, setId)
    .input("ViewerId", sql.Int, optionalViewer(req).id)
    .query(`
      SELECT SetId,Title FROM FlashcardSets
      WHERE SetId=@SetId AND
        (UserId=@ViewerId OR (IsPublic=1 AND IsHidden=0 AND ApprovalStatus=N'Approved'))
    `);
  const set = setResult.recordset[0];
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền truy cập." });
  const cards = await pool.request()
    .input("SetId", sql.Int, setId)
    .query(`
      SELECT TOP (10) CardId,Term,Definition,Pronunciation,PartOfSpeech,Example,
        COALESCE(NULLIF(LTRIM(RTRIM(ExampleMeaning)),N''),N'Chưa có nghĩa tiếng Việt cho câu này.') ExampleMeaning
      FROM Flashcards
      WHERE SetId=@SetId AND NULLIF(LTRIM(RTRIM(Term)),N'') IS NOT NULL
      ORDER BY NEWID()
    `);
  res.json({
    setId: set.SetId,
    setTitle: set.Title,
    gameType: "listening_typing",
    questions: cards.recordset.map((card) => ({
      cardId: card.CardId,
      term: card.Term,
      definition: card.Definition,
      pronunciation: card.Pronunciation,
      partOfSpeech: card.PartOfSpeech,
      example: card.Example,
      exampleMeaning: card.ExampleMeaning
    }))
  });
}));

router.post("/result", auth, asyncHandler(async (req, res) => {
  const {
    setId, gameType, score, totalQuestions,
    correctAnswers, wrongAnswers, timeSpentSeconds
  } = req.body;
  const allowedTypes = ["matching", "sentence_order", "fill_blank", "listening_typing"];
  const numbers = [score, totalQuestions, correctAnswers, wrongAnswers, timeSpentSeconds].map(Number);

  if (!allowedTypes.includes(gameType)) {
    return res.status(400).json({ message: "Loại trò chơi không hợp lệ." });
  }
  if (numbers.some((value) => !Number.isInteger(value) || value < 0 || value > 100000)) {
    return res.status(400).json({ message: "Kết quả trò chơi không hợp lệ." });
  }
  const normalizedSetId = Number(setId);
  if (!Number.isInteger(normalizedSetId) || normalizedSetId <= 0) {
    return res.status(400).json({ message: "SetId không hợp lệ." });
  }
  if (numbers[2] > numbers[1]) {
    return res.status(400).json({ message: "Số câu đúng không thể lớn hơn tổng số câu." });
  }

  const pool = await getPool();
  const setCheck = await pool.request()
    .input("SetId", sql.Int, normalizedSetId)
    .query("SELECT SetId FROM FlashcardSets WHERE SetId=@SetId");
  if (!setCheck.recordset[0]) return res.status(404).json({ message: "Không tìm thấy bộ từ." });

  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .input("SetId", sql.Int, normalizedSetId)
    .input("GameType", sql.NVarChar(50), gameType)
    .input("Score", sql.Int, numbers[0])
    .input("TotalQuestions", sql.Int, numbers[1])
    .input("CorrectAnswers", sql.Int, numbers[2])
    .input("WrongAnswers", sql.Int, numbers[3])
    .input("TimeSpentSeconds", sql.Int, numbers[4])
    .query(`
      INSERT INTO GameResults(
        UserId,SetId,GameType,Score,TotalQuestions,
        CorrectAnswers,WrongAnswers,TimeSpentSeconds
      )
      OUTPUT INSERTED.*
      VALUES(
        @UserId,@SetId,@GameType,@Score,@TotalQuestions,
        @CorrectAnswers,@WrongAnswers,@TimeSpentSeconds
      );

      IF OBJECT_ID(N'StudyStreaks',N'U') IS NOT NULL
      BEGIN
        DECLARE @Today DATE=CAST(GETDATE() AS DATE);
        IF NOT EXISTS(SELECT 1 FROM StudyStreaks WHERE UserId=@UserId)
          INSERT INTO StudyStreaks(UserId,CurrentStreak,LongestStreak,LastStudyDate)
          VALUES(@UserId,1,1,@Today);
        ELSE IF EXISTS(SELECT 1 FROM StudyStreaks WHERE UserId=@UserId AND (LastStudyDate IS NULL OR LastStudyDate<>@Today))
        BEGIN
          UPDATE StudyStreaks SET
            CurrentStreak=CASE WHEN LastStudyDate=DATEADD(DAY,-1,@Today) THEN CurrentStreak+1 ELSE 1 END,
            LastStudyDate=@Today,UpdatedAt=GETDATE()
          WHERE UserId=@UserId;
          UPDATE StudyStreaks SET
            LongestStreak=CASE WHEN CurrentStreak>LongestStreak THEN CurrentStreak ELSE LongestStreak END
          WHERE UserId=@UserId;
        END
      END

      IF OBJECT_ID(N'UserPoints',N'U') IS NOT NULL
      BEGIN
        MERGE UserPoints AS target
        USING (SELECT @UserId UserId) AS source
        ON target.UserId=source.UserId
        WHEN MATCHED THEN UPDATE SET
          GamePoints=target.GamePoints+@Score,
          TotalPoints=target.TotalPoints+@Score,
          UpdatedAt=GETDATE()
        WHEN NOT MATCHED THEN
          INSERT(UserId,TotalPoints,GamePoints)
          VALUES(@UserId,@Score,@Score);
      END
    `);
  await updateMission(pool, req.user.id, "play_game", 1);
  await checkBadges(pool, req.user.id);
  res.status(201).json(result.recordset[0]);
}));

router.get("/my-results", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .query(`
      SELECT r.GameResultId,r.SetId,s.Title SetTitle,r.GameType,r.Score,
        r.TotalQuestions,r.CorrectAnswers,r.WrongAnswers,r.TimeSpentSeconds,r.PlayedAt
      FROM GameResults r
      LEFT JOIN FlashcardSets s ON s.SetId=r.SetId
      WHERE r.UserId=@UserId
      ORDER BY r.PlayedAt DESC,r.GameResultId DESC
    `);
  res.json(result.recordset);
}));

module.exports = router;
