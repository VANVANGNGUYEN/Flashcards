const express = require("express");
const jwt = require("jsonwebtoken");
const { getPool } = require("../config/db");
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
  return pattern.test(example) ? example.replace(pattern, "______") : `${example} (Từ cần điền: ______)`;
}

async function loadSet(pool, req, setId) {
  const viewer = optionalViewer(req);
  const result = await pool.query(`
    SELECT setid AS "SetId",title AS "Title" FROM flashcardsets
    WHERE setid=$1 AND (userid=$2 OR $3=true OR (ispublic=true AND ishidden=false AND approvalstatus='Approved'))`,
    [setId, viewer.id, viewer.isAdmin]);
  return result.rows[0];
}

async function gameCards(req, res, requireExample) {
  const setId = Number(req.params.setId);
  const pool = await getPool();
  const set = await loadSet(pool, req, setId);
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền truy cập." });
  const result = await pool.query(`
    SELECT cardid AS "CardId",term AS "Term",definition AS "Definition",
      example AS "Example",COALESCE(NULLIF(examplemeaning,''),definition) AS "ExampleMeaning",
      pronunciation AS "Pronunciation",partofspeech AS "PartOfSpeech"
    FROM flashcards
    WHERE setid=$1 AND trim(term)<>'' AND trim(definition)<>''
      ${requireExample ? "AND trim(COALESCE(example,''))<>''" : ""}
    ORDER BY RANDOM() LIMIT 10`, [setId]);
  res.json({
    setId: set.SetId,
    setTitle: set.Title,
    gameType: requireExample ? "sentence_order" : "matching",
    questions: result.rows.map((card) => ({
      cardId: card.CardId,
      term: card.Term,
      definition: card.Definition,
      ...(requireExample ? { example: card.Example, exampleMeaning: card.ExampleMeaning } : {})
    }))
  });
}

router.get("/matching/:setId", asyncHandler((req, res) => gameCards(req, res, false)));
router.get("/sentence-order/:setId", asyncHandler((req, res) => gameCards(req, res, true)));

router.get("/fill-blank/:setId", asyncHandler(async (req, res) => {
  const setId = Number(req.params.setId);
  const pool = await getPool();
  const set = await loadSet(pool, req, setId);
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền truy cập." });
  const result = await pool.query(`
    SELECT cardid AS "CardId",term AS "Term",definition AS "Definition",example AS "Example",
      COALESCE(NULLIF(examplemeaning,''),definition) AS "ExampleMeaning"
    FROM flashcards WHERE setid=$1 AND trim(term)<>'' AND trim(COALESCE(example,''))<>''
    ORDER BY RANDOM() LIMIT 10`, [setId]);
  res.json({
    setId: set.SetId,
    setTitle: set.Title,
    gameType: "fill_blank",
    questions: result.rows.map((card) => ({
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
  const setId = Number(req.params.setId);
  const pool = await getPool();
  const set = await loadSet(pool, req, setId);
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền truy cập." });
  const result = await pool.query(`
    SELECT cardid AS "CardId",term AS "Term",definition AS "Definition",pronunciation AS "Pronunciation",
      partofspeech AS "PartOfSpeech",example AS "Example",COALESCE(NULLIF(examplemeaning,''),definition) AS "ExampleMeaning"
    FROM flashcards WHERE setid=$1 AND trim(term)<>'' ORDER BY RANDOM() LIMIT 10`, [setId]);
  res.json({
    setId: set.SetId,
    setTitle: set.Title,
    gameType: "listening_typing",
    questions: result.rows.map((card) => ({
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
  const { setId, gameType, score = 0, totalQuestions = 0, correctAnswers = 0, wrongAnswers = 0, timeSpentSeconds = 0 } = req.body;
  const allowedTypes = ["matching", "sentence_order", "fill_blank", "listening_typing"];
  if (!allowedTypes.includes(gameType)) return res.status(400).json({ message: "Loại trò chơi không hợp lệ." });
  const pool = await getPool();
  const result = await pool.query(`
    INSERT INTO gameresults(userid,setid,gametype,score,totalquestions,correctanswers,wronganswers,timespentseconds)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    RETURNING gameresultid AS "GameResultId",userid AS "UserId",setid AS "SetId",gametype AS "GameType",
      score AS "Score",totalquestions AS "TotalQuestions",correctanswers AS "CorrectAnswers",
      wronganswers AS "WrongAnswers",timespentseconds AS "TimeSpentSeconds",playedat AS "PlayedAt"`,
    [req.user.id, setId, gameType, score, totalQuestions, correctAnswers, wrongAnswers, timeSpentSeconds]);
  await pool.query(`
    INSERT INTO userpoints(userid,totalpoints,gamepoints)
    VALUES($1,$2,$2)
    ON CONFLICT(userid) DO UPDATE SET totalpoints=userpoints.totalpoints+$2,gamepoints=userpoints.gamepoints+$2,updatedat=NOW()`,
    [req.user.id, score]);
  await updateMission(pool, req.user.id, "play_game", 1);
  await checkBadges(pool, req.user.id);
  res.status(201).json(result.rows[0]);
}));

router.get("/my-results", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT r.gameresultid AS "GameResultId",r.setid AS "SetId",s.title AS "SetTitle",
      r.gametype AS "GameType",r.score AS "Score",r.totalquestions AS "TotalQuestions",
      r.correctanswers AS "CorrectAnswers",r.wronganswers AS "WrongAnswers",
      r.timespentseconds AS "TimeSpentSeconds",r.playedat AS "PlayedAt"
    FROM gameresults r LEFT JOIN flashcardsets s ON s.setid=r.setid
    WHERE r.userid=$1 ORDER BY r.playedat DESC,r.gameresultid DESC`, [req.user.id]);
  res.json(result.rows);
}));

module.exports = router;
