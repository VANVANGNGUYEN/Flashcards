const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

const stopwords = new Set("a an the is are am to of in on at for with and or but will can could should would this that these those it he she they we you i".split(" "));

function extractSentences(text) {
  return String(text || "").match(/[^.!?]+[.!?]?/g)?.map((item) => item.trim()).filter(Boolean) || [];
}

function extractWords(text) {
  const seen = new Set();
  return String(text || "").toLowerCase().match(/[a-z']+/g)?.map((word) => word.replace(/^'+|'+$/g, ""))
    .filter((word) => word.length >= 3 && !stopwords.has(word))
    .filter((word) => !seen.has(word) && seen.add(word)).slice(0, 30) || [];
}

router.post("/analyze", asyncHandler(async (req, res) => {
  const sourceText = String(req.body.sourceText || "").trim();
  const setId = Number(req.body.setId) || null;
  if (sourceText.length < 10) return res.status(400).json({ message: "Vui lòng dán đoạn văn tiếng Anh dài hơn." });
  const words = extractWords(sourceText);
  const sentences = extractSentences(sourceText);
  const pool = await getPool();
  if (setId) {
    const owns = await pool.query("SELECT setid FROM flashcardsets WHERE setid=$1 AND userid=$2", [setId, req.user.id]);
    if (!owns.rows[0]) return res.status(403).json({ message: "Bạn không có quyền thêm từ vào list này." });
  }
  const session = await pool.query(`
    INSERT INTO generatedflashcardsessions(userid,sourcetext,targetsetid,totalwords,selectedwords)
    VALUES($1,$2,$3,$4,$4) RETURNING sessionid`, [req.user.id, sourceText, setId, words.length]);
  const sessionId = session.rows[0].sessionid;
  const candidates = [];
  for (const word of words) {
    const existing = await pool.query("SELECT definition,partofspeech FROM flashcards WHERE lower(term)=$1 ORDER BY cardid DESC LIMIT 1", [word]);
    const sentence = sentences.find((item) => new RegExp(`\\b${word}\\b`, "i").test(item)) || "";
    const inserted = await pool.query(`
      INSERT INTO generatedflashcardcandidates(sessionid,word,suggesteddefinition,examplesentence,examplemeaning,partofspeech)
      VALUES($1,$2,$3,$4,'',$5)
      RETURNING candidateid AS "candidateId",word,suggesteddefinition AS "suggestedDefinition",
        examplesentence AS "exampleSentence",examplemeaning AS "exampleMeaning",partofspeech AS "partOfSpeech"`,
      [sessionId, word, existing.rows[0]?.definition || "", sentence, existing.rows[0]?.partofspeech || ""]);
    candidates.push(inserted.rows[0]);
  }
  res.status(201).json({ sessionId, totalWords: words.length, candidates });
}));

router.post("/create-cards", asyncHandler(async (req, res) => {
  const sessionId = Number(req.body.sessionId);
  const setId = Number(req.body.setId);
  const cards = Array.isArray(req.body.cards) ? req.body.cards : [];
  if (!setId || !sessionId || !cards.length) return res.status(400).json({ message: "Thiếu session, list hoặc danh sách từ cần tạo." });
  const pool = await getPool();
  const owns = await pool.query("SELECT setid FROM flashcardsets WHERE setid=$1 AND userid=$2", [setId, req.user.id]);
  if (!owns.rows[0]) return res.status(403).json({ message: "Bạn không có quyền thêm từ vào list này." });
  let created = 0;
  for (const card of cards) {
    const term = String(card.term || "").trim();
    const definition = String(card.definition || "").trim();
    if (!term || !definition) continue;
    await pool.query(`
      INSERT INTO flashcards(setid,term,definition,example,examplemeaning,pronunciation,partofspeech,imageurl)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [setId, term, definition, card.example?.trim() || "", card.exampleMeaning?.trim() || "", card.pronunciation?.trim() || "", card.partOfSpeech?.trim() || "", card.imageUrl?.trim() || ""]);
    if (card.candidateId) await pool.query("UPDATE generatedflashcardcandidates SET isselected=true WHERE candidateid=$1", [card.candidateId]);
    created += 1;
  }
  await pool.query("UPDATE generatedflashcardsessions SET createdcards=$1 WHERE sessionid=$2", [created, sessionId]);
  await updateMission(pool, req.user.id, "create_cards", created);
  res.status(201).json({ createdCards: created, earnedBadges: await checkBadges(pool, req.user.id) });
}));

module.exports = router;
