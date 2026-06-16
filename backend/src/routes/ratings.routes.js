const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { createNotification } = require("../utils/notifications");

const router = express.Router();

router.get("/set/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const summary = await pool.query("SELECT COALESCE(AVG(rating),0)::numeric(10,2) AS \"averageRating\",COUNT(*)::int AS \"totalRatings\" FROM setratings WHERE setid=$1", [req.params.setId]);
  const ratings = await pool.query(`
    SELECT r.ratingid AS "RatingId",r.userid AS "UserId",u.fullname AS "FullName",u.avatarurl AS "AvatarUrl",
      r.rating AS "Rating",r.comment AS "Comment",r.createdat AS "CreatedAt"
    FROM setratings r JOIN users u ON u.userid=r.userid WHERE r.setid=$1 ORDER BY r.updatedat DESC`, [req.params.setId]);
  res.json({ ...summary.rows[0], ratings: ratings.rows });
}));

router.post("/set/:setId", auth, asyncHandler(async (req, res) => {
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: "Đánh giá phải từ 1 đến 5 sao." });
  const pool = await getPool();
  const owner = await pool.query("SELECT userid,title FROM flashcardsets WHERE setid=$1", [req.params.setId]);
  if (!owner.rows[0]) return res.status(404).json({ message: "Không tìm thấy list." });
  const result = await pool.query(`
    INSERT INTO setratings(userid,setid,rating,comment)
    VALUES($1,$2,$3,$4)
    ON CONFLICT(userid,setid) DO UPDATE SET rating=EXCLUDED.rating,comment=EXCLUDED.comment,updatedat=NOW()
    RETURNING ratingid AS "RatingId",userid AS "UserId",setid AS "SetId",rating AS "Rating",comment AS "Comment",createdat AS "CreatedAt",updatedat AS "UpdatedAt"`,
    [req.user.id, req.params.setId, rating, req.body.comment?.trim() || ""]);
  if (owner.rows[0].userid !== req.user.id) {
    await createNotification(pool, owner.rows[0].userid, "Đánh giá mới", `List "${owner.rows[0].title}" vừa có đánh giá mới.`, "success", `set-detail.html?id=${req.params.setId}`);
  }
  res.json(result.rows[0]);
}));

router.delete("/:ratingId", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query("DELETE FROM setratings WHERE ratingid=$1 AND (userid=$2 OR $3=true)", [req.params.ratingId, req.user.id, req.user.role === "Admin"]);
  if (!result.rowCount) return res.status(404).json({ message: "Không tìm thấy đánh giá hoặc bạn không có quyền xóa." });
  res.json({ message: "Đã xóa đánh giá." });
}));

module.exports = router;
