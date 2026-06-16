const express = require("express");
const jwt = require("jsonwebtoken");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

const setSelect = `
  SELECT s.setid AS "SetId",s.userid AS "UserId",s.categoryid AS "CategoryId",
    s.title AS "Title",s.description AS "Description",s.ispublic AS "IsPublic",
    s.ishidden AS "IsHidden",s.viewcount AS "ViewCount",s.studycount AS "StudyCount",
    s.clonefromsetid AS "CloneFromSetId",s.approvalstatus AS "ApprovalStatus",
    s.rejectionreason AS "RejectionReason",s.createdat AS "CreatedAt",
    u.fullname AS "AuthorName",c.categoryname AS "CategoryName",
    (SELECT COUNT(*)::int FROM flashcards f WHERE f.setid=s.setid) AS "CardCount",
    EXISTS(SELECT 1 FROM favorites fav WHERE fav.setid=s.setid AND fav.userid=$1) AS "IsFavorite"
  FROM flashcardsets s
  JOIN users u ON u.userid=s.userid
  LEFT JOIN categories c ON c.categoryid=s.categoryid
`;

function optionalViewer(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET || "flashcard_secret_key");
    return { id: user.id, isAdmin: user.role === "Admin" };
  } catch {
    return { id: 0, isAdmin: false };
  }
}

router.get("/search", asyncHandler(async (req, res) => {
  const viewer = optionalViewer(req);
  const pool = await getPool();
  const result = await pool.query(`${setSelect}
    WHERE s.ispublic=true AND s.ishidden=false AND s.approvalstatus='Approved' AND s.title ILIKE $2
    ORDER BY s.createdat DESC`, [viewer.id, `%${req.query.q || ""}%`]);
  res.json(result.rows);
}));

router.get("/public", asyncHandler(async (req, res) => {
  const viewer = optionalViewer(req);
  const pool = await getPool();
  const result = await pool.query(`${setSelect}
    WHERE s.ispublic=true AND s.ishidden=false AND s.approvalstatus='Approved'
    ORDER BY s.studycount DESC,s.createdat DESC`, [viewer.id]);
  res.json(result.rows);
}));

router.get("/my", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`${setSelect} WHERE s.userid=$1 ORDER BY s.createdat DESC`, [req.user.id]);
  res.json(result.rows);
}));

router.get("/meta/categories", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.query(`SELECT categoryid AS "CategoryId",categoryname AS "CategoryName",description AS "Description" FROM categories ORDER BY categoryname`);
  res.json(result.rows);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const viewer = optionalViewer(req);
  const pool = await getPool();
  const result = await pool.query(`${setSelect}
    WHERE s.setid=$2 AND (s.userid=$1 OR $3=true OR (s.ispublic=true AND s.ishidden=false AND s.approvalstatus='Approved'))`,
    [viewer.id, req.params.id, viewer.isAdmin]);
  const set = result.rows[0];
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ vựng." });
  await pool.query("UPDATE flashcardsets SET viewcount=viewcount+1 WHERE setid=$1", [req.params.id]);
  const cards = await pool.query(`SELECT cardid AS "CardId",setid AS "SetId",term AS "Term",definition AS "Definition",
    example AS "Example",examplemeaning AS "ExampleMeaning",pronunciation AS "Pronunciation",
    partofspeech AS "PartOfSpeech",imageurl AS "ImageUrl",createdat AS "CreatedAt"
    FROM flashcards WHERE setid=$1 ORDER BY cardid`, [req.params.id]);
  res.json({ ...set, cards: cards.rows });
}));

router.post("/", auth, asyncHandler(async (req, res) => {
  const { title, description, categoryId, isPublic = true } = req.body;
  if (!title?.trim()) return res.status(400).json({ message: "Tên bộ từ vựng là bắt buộc." });
  const approval = Boolean(isPublic) && req.user.role !== "Admin" ? "Pending" : "Approved";
  const pool = await getPool();
  const result = await pool.query(`
    INSERT INTO flashcardsets(userid,categoryid,title,description,ispublic,approvalstatus)
    VALUES($1,$2,$3,$4,$5,$6)
    RETURNING setid AS "SetId",userid AS "UserId",categoryid AS "CategoryId",title AS "Title",
      description AS "Description",ispublic AS "IsPublic",approvalstatus AS "ApprovalStatus",createdat AS "CreatedAt"`,
    [req.user.id, categoryId || null, title.trim(), description?.trim() || "", Boolean(isPublic), approval]);
  res.status(201).json(result.rows[0]);
}));

router.post("/:id/clone", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const source = await pool.query("SELECT * FROM flashcardsets WHERE setid=$1 AND ispublic=true AND ishidden=false AND approvalstatus='Approved' AND userid<>$2", [req.params.id, req.user.id]);
  if (!source.rows[0]) return res.status(400).json({ message: "Chỉ có thể sao chép list công khai của người dùng khác." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const newSet = await client.query(`
      INSERT INTO flashcardsets(userid,categoryid,title,description,ispublic,clonefromsetid,approvalstatus)
      VALUES($1,$2,$3,$4,false,$5,'Approved') RETURNING setid`,
      [req.user.id, source.rows[0].categoryid, `Bản sao - ${source.rows[0].title}`, source.rows[0].description, source.rows[0].setid]);
    await client.query(`INSERT INTO flashcards(setid,term,definition,example,examplemeaning,pronunciation,partofspeech,imageurl)
      SELECT $1,term,definition,example,examplemeaning,pronunciation,partofspeech,imageurl FROM flashcards WHERE setid=$2`,
      [newSet.rows[0].setid, req.params.id]);
    await client.query("COMMIT");
    res.status(201).json({ message: "Clone list thành công", newSetId: newSet.rows[0].setid });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

router.put("/:id", auth, asyncHandler(async (req, res) => {
  const { title, description, categoryId, isPublic } = req.body;
  const pool = await getPool();
  const result = await pool.query(`
    UPDATE flashcardsets SET title=$1,description=$2,categoryid=$3,ispublic=$4,
      approvalstatus=CASE WHEN $4=true THEN 'Pending' ELSE 'Approved' END,
      rejectionreason=NULL
    WHERE setid=$5 AND userid=$6
    RETURNING setid AS "SetId",userid AS "UserId",categoryid AS "CategoryId",title AS "Title",
      description AS "Description",ispublic AS "IsPublic",approvalstatus AS "ApprovalStatus"`,
    [title?.trim(), description?.trim() || "", categoryId || null, Boolean(isPublic), req.params.id, req.user.id]);
  if (!result.rows[0]) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền sửa." });
  res.json(result.rows[0]);
}));

router.delete("/:id", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query("DELETE FROM flashcardsets WHERE setid=$1 AND userid=$2", [req.params.id, req.user.id]);
  if (!result.rowCount) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền xóa." });
  res.json({ message: "Đã xóa bộ từ vựng." });
}));

module.exports = router;
