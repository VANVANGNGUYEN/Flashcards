const express = require("express");
const jwt = require("jsonwebtoken");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
const fallbackImage = "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=600&q=80";

function optionalViewer(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET || "flashcard_secret_key");
    return { id: user.id, isAdmin: user.role === "Admin" };
  } catch {
    return { id: 0, isAdmin: false };
  }
}

async function ownsSet(pool, setId, userId) {
  const result = await pool.query("SELECT setid FROM flashcardsets WHERE setid=$1 AND userid=$2", [setId, userId]);
  return Boolean(result.rows[0]);
}

const cardColumns = `cardid AS "CardId",setid AS "SetId",term AS "Term",definition AS "Definition",
  example AS "Example",examplemeaning AS "ExampleMeaning",pronunciation AS "Pronunciation",
  partofspeech AS "PartOfSpeech",imageurl AS "ImageUrl",createdat AS "CreatedAt"`;

router.get("/sets/:setId/cards", asyncHandler(async (req, res) => {
  const viewer = optionalViewer(req);
  const pool = await getPool();
  const result = await pool.query(`
    SELECT f.${cardColumns.replaceAll(",", ",f.")}
    FROM flashcards f JOIN flashcardsets s ON s.setid=f.setid
    WHERE f.setid=$1 AND (s.userid=$2 OR $3=true OR (s.ispublic=true AND s.ishidden=false AND s.approvalstatus='Approved'))
    ORDER BY f.cardid`, [req.params.setId, viewer.id, viewer.isAdmin]);
  res.json(result.rows);
}));

router.post("/sets/:setId/cards", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  if (!(await ownsSet(pool, req.params.setId, req.user.id))) {
    return res.status(403).json({ message: "Bạn không có quyền thêm từ vào bộ này." });
  }
  const { term, definition, example, pronunciation, partOfSpeech, imageUrl } = req.body;
  const exampleMeaning = req.body.exampleMeaning ?? req.body.ExampleMeaning;
  if (!term?.trim() || !definition?.trim()) return res.status(400).json({ message: "Từ và định nghĩa là bắt buộc." });
  const result = await pool.query(`
    INSERT INTO flashcards(setid,term,definition,example,examplemeaning,pronunciation,partofspeech,imageurl)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    RETURNING ${cardColumns}`,
    [req.params.setId, term.trim(), definition.trim(), example?.trim() || "", exampleMeaning?.trim() || "", pronunciation?.trim() || "", partOfSpeech?.trim() || "", imageUrl?.trim() || fallbackImage]);
  await updateMission(pool, req.user.id, "create_cards", 1);
  await checkBadges(pool, req.user.id);
  res.status(201).json(result.rows[0]);
}));

router.put("/cards/:cardId", auth, asyncHandler(async (req, res) => {
  const { term, definition, example, pronunciation, partOfSpeech, imageUrl } = req.body;
  const exampleMeaning = req.body.exampleMeaning ?? req.body.ExampleMeaning;
  const pool = await getPool();
  const result = await pool.query(`
    UPDATE flashcards f SET term=$1,definition=$2,example=$3,examplemeaning=$4,
      pronunciation=$5,partofspeech=$6,imageurl=$7
    FROM flashcardsets s
    WHERE s.setid=f.setid AND f.cardid=$8 AND s.userid=$9
    RETURNING f.cardid AS "CardId",f.setid AS "SetId",f.term AS "Term",f.definition AS "Definition",
      f.example AS "Example",f.examplemeaning AS "ExampleMeaning",f.pronunciation AS "Pronunciation",
      f.partofspeech AS "PartOfSpeech",f.imageurl AS "ImageUrl",f.createdat AS "CreatedAt"`,
    [term?.trim(), definition?.trim(), example?.trim() || "", exampleMeaning?.trim() || "", pronunciation?.trim() || "", partOfSpeech?.trim() || "", imageUrl?.trim() || fallbackImage, req.params.cardId, req.user.id]);
  if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy từ hoặc bạn không có quyền sửa." });
  res.json(result.rows[0]);
}));

router.delete("/cards/:cardId", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    DELETE FROM flashcards f USING flashcardsets s
    WHERE s.setid=f.setid AND f.cardid=$1 AND s.userid=$2`,
    [req.params.cardId, req.user.id]);
  if (!result.rowCount) return res.status(404).json({ message: "Không tìm thấy từ hoặc bạn không có quyền xóa." });
  res.json({ message: "Đã xóa từ." });
}));

module.exports = router;
