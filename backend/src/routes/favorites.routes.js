const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(auth);

router.get("/", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id)
    .query(`SELECT s.*,u.FullName AuthorName,c.CategoryName,
      (SELECT COUNT(*) FROM Flashcards WHERE SetId=s.SetId) CardCount,CAST(1 AS BIT) IsFavorite
      FROM Favorites f JOIN FlashcardSets s ON s.SetId=f.SetId JOIN Users u ON u.UserId=s.UserId
      LEFT JOIN Categories c ON c.CategoryId=s.CategoryId
      WHERE f.UserId=@UserId AND s.IsHidden=0 ORDER BY f.CreatedAt DESC`);
  res.json(result.recordset);
}));

router.post("/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.request().input("UserId", sql.Int, req.user.id).input("SetId", sql.Int, req.params.setId)
    .query(`IF NOT EXISTS(SELECT 1 FROM Favorites WHERE UserId=@UserId AND SetId=@SetId)
      INSERT INTO Favorites(UserId,SetId) VALUES(@UserId,@SetId)`);
  res.status(201).json({ message: "Đã lưu vào danh sách yêu thích." });
}));

router.delete("/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await pool.request().input("UserId", sql.Int, req.user.id).input("SetId", sql.Int, req.params.setId)
    .query("DELETE FROM Favorites WHERE UserId=@UserId AND SetId=@SetId");
  res.json({ message: "Đã bỏ khỏi danh sách yêu thích." });
}));

module.exports = router;
