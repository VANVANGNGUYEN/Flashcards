const express = require("express");
const { getPool, sql } = require("../config/db");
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
    const owns = await pool.request().input("SetId", sql.Int, setId).input("UserId", sql.Int, req.user.id)
      .query("SELECT SetId FROM FlashcardSets WHERE SetId=@SetId AND UserId=@UserId");
    if (!owns.recordset[0]) return res.status(403).json({ message: "Bạn không có quyền thêm từ vào list này." });
  }
  const session = await pool.request().input("UserId", sql.Int, req.user.id)
    .input("SourceText", sql.NVarChar(sql.MAX), sourceText).input("TargetSetId", sql.Int, setId)
    .input("TotalWords", sql.Int, words.length)
    .query("INSERT GeneratedFlashcardSessions(UserId,SourceText,TargetSetId,TotalWords,SelectedWords) OUTPUT INSERTED.* VALUES(@UserId,@SourceText,@TargetSetId,@TotalWords,@TotalWords)");
  const sessionId = session.recordset[0].SessionId;
  const candidates = [];
  for (const word of words) {
    const existing = await pool.request().input("Word", sql.NVarChar(200), word)
      .query("SELECT TOP 1 Definition,PartOfSpeech FROM Flashcards WHERE LOWER(Term)=@Word ORDER BY CardId DESC");
    const sentence = sentences.find((item) => new RegExp(`\\b${word}\\b`, "i").test(item)) || "";
    const inserted = await pool.request().input("SessionId", sql.Int, sessionId)
      .input("Word", sql.NVarChar(200), word)
      .input("Definition", sql.NVarChar(500), existing.recordset[0]?.Definition || "")
      .input("Example", sql.NVarChar(1000), sentence)
      .input("PartOfSpeech", sql.NVarChar(50), existing.recordset[0]?.PartOfSpeech || "")
      .query(`INSERT GeneratedFlashcardCandidates(SessionId,Word,SuggestedDefinition,ExampleSentence,ExampleMeaning,PartOfSpeech)
        OUTPUT INSERTED.* VALUES(@SessionId,@Word,@Definition,@Example,N'',@PartOfSpeech)`);
    candidates.push({
      candidateId: inserted.recordset[0].CandidateId,
      word,
      suggestedDefinition: inserted.recordset[0].SuggestedDefinition || "",
      exampleSentence: inserted.recordset[0].ExampleSentence || "",
      exampleMeaning: "",
      partOfSpeech: inserted.recordset[0].PartOfSpeech || ""
    });
  }
  res.status(201).json({ sessionId, totalWords: words.length, candidates });
}));

router.post("/create-cards", asyncHandler(async (req, res) => {
  const sessionId = Number(req.body.sessionId);
  const setId = Number(req.body.setId);
  const cards = Array.isArray(req.body.cards) ? req.body.cards : [];
  if (!setId || !sessionId || !cards.length) return res.status(400).json({ message: "Thiếu session, list hoặc danh sách từ cần tạo." });
  const pool = await getPool();
  const owns = await pool.request().input("SetId", sql.Int, setId).input("UserId", sql.Int, req.user.id)
    .query("SELECT SetId FROM FlashcardSets WHERE SetId=@SetId AND UserId=@UserId");
  if (!owns.recordset[0]) return res.status(403).json({ message: "Bạn không có quyền thêm từ vào list này." });
  let created = 0;
  for (const card of cards) {
    const term = String(card.term || "").trim();
    const definition = String(card.definition || "").trim();
    if (!term || !definition) continue;
    await pool.request().input("SetId", sql.Int, setId).input("Term", sql.NVarChar(200), term)
      .input("Definition", sql.NVarChar(500), definition).input("Example", sql.NVarChar(1000), card.example?.trim() || "")
      .input("ExampleMeaning", sql.NVarChar(1000), card.exampleMeaning?.trim() || "")
      .input("Pronunciation", sql.NVarChar(100), card.pronunciation?.trim() || "")
      .input("PartOfSpeech", sql.NVarChar(50), card.partOfSpeech?.trim() || "")
      .input("ImageUrl", sql.NVarChar(500), card.imageUrl?.trim() || "")
      .query(`INSERT Flashcards(SetId,Term,Definition,Example,ExampleMeaning,Pronunciation,PartOfSpeech,ImageUrl)
        VALUES(@SetId,@Term,@Definition,@Example,@ExampleMeaning,@Pronunciation,@PartOfSpeech,@ImageUrl)`);
    if (card.candidateId) await pool.request().input("CandidateId", sql.Int, card.candidateId)
      .query("UPDATE GeneratedFlashcardCandidates SET IsSelected=1 WHERE CandidateId=@CandidateId");
    created += 1;
  }
  await pool.request().input("SessionId", sql.Int, sessionId).input("Created", sql.Int, created)
    .query("UPDATE GeneratedFlashcardSessions SET CreatedCards=@Created WHERE SessionId=@SessionId");
  await updateMission(pool, req.user.id, "create_cards", created);
  const earnedBadges = await checkBadges(pool, req.user.id);
  res.status(201).json({ createdCards: created, earnedBadges });
}));

module.exports = router;
