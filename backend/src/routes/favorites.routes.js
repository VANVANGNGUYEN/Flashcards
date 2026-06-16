const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(auth);

router.get("/", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT s.setid AS "SetId",s.title AS "Title",s.description AS "Description",s.studycount AS "StudyCount",
      u.fullname AS "AuthorName",c.categoryname AS "CategoryName",
      (SELECT COUNT(*)::int FROM flashcards f WHERE f.setid=s.setid) AS "CardCount",
      true AS "IsFavorite"
    FROM favorites fav JOIN flashcardsets s ON s.setid=fav.setid
    JOIN users u ON u.userid=s.userid LEFT JOIN categories c ON c.categoryid=s.categoryid
    WHERE fav.userid=$1 ORDER BY fav.createdat DESC`, [req.user.id]);
  res.json(result.rows);
}));

router.post("/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.query("INSERT INTO favorites(userid,setid) VALUES($1,$2) ON CONFLICT(userid,setid) DO NOTHING", [req.user.id, req.params.setId]);
  res.status(201).json({ message: "Đã lưu vào yêu thích." });
}));

router.delete("/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.query("DELETE FROM favorites WHERE userid=$1 AND setid=$2", [req.user.id, req.params.setId]);
  res.json({ message: "Đã bỏ yêu thích." });
}));

module.exports = router;
