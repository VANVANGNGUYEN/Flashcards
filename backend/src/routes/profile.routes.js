const express = require("express");
const bcrypt = require("bcryptjs");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(auth);

router.get("/me", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .query(`
      SELECT u.UserId,u.FullName,u.Email,u.Role,u.AvatarUrl,u.CreatedAt,
        (SELECT COUNT(*) FROM FlashcardSets s WHERE s.UserId=u.UserId) totalSets,
        (SELECT COUNT(*) FROM Flashcards f JOIN FlashcardSets s ON s.SetId=f.SetId WHERE s.UserId=u.UserId) totalCards,
        (SELECT COUNT(*) FROM GameResults g WHERE g.UserId=u.UserId) totalGamePlayed,
        (SELECT COUNT(*) FROM QuizResults q WHERE q.UserId=u.UserId) totalQuizTaken,
        ISNULL((SELECT TotalPoints FROM UserPoints p WHERE p.UserId=u.UserId),0) totalPoints,
        ISNULL((SELECT CurrentStreak FROM StudyStreaks st WHERE st.UserId=u.UserId),0) currentStreak,
        ISNULL((SELECT LongestStreak FROM StudyStreaks st WHERE st.UserId=u.UserId),0) longestStreak,
        ISNULL((SELECT COUNT(*) FROM UserCardMemory m WHERE m.UserId=u.UserId AND m.RememberLevel>=3),0) rememberedCards,
        ISNULL((SELECT COUNT(*) FROM UserCardMemory m WHERE m.UserId=u.UserId AND m.IsDifficult=1),0) difficultCards
      FROM Users u WHERE u.UserId=@UserId
    `);
  if (!result.recordset[0]) return res.status(404).json({ message: "Không tìm thấy người dùng." });
  res.json(result.recordset[0]);
}));

router.put("/me", asyncHandler(async (req, res) => {
  const fullName = req.body.fullName?.trim();
  const avatarUrl = req.body.avatarUrl?.trim() || "";
  if (!fullName || fullName.length > 100) {
    return res.status(400).json({ message: "Họ tên không hợp lệ." });
  }
  if (avatarUrl.length > 500) {
    return res.status(400).json({ message: "URL ảnh đại diện quá dài." });
  }
  const pool = await getPool();
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .input("FullName", sql.NVarChar(100), fullName)
    .input("AvatarUrl", sql.NVarChar(500), avatarUrl)
    .query(`
      UPDATE Users SET FullName=@FullName,AvatarUrl=@AvatarUrl
      OUTPUT INSERTED.UserId,INSERTED.FullName,INSERTED.Email,INSERTED.Role,INSERTED.AvatarUrl
      WHERE UserId=@UserId
    `);
  res.json(result.recordset[0]);
}));

router.put("/change-password", asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: "Mật khẩu mới phải có ít nhất 6 ký tự." });
  }
  const pool = await getPool();
  const userResult = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .query("SELECT PasswordHash FROM Users WHERE UserId=@UserId");
  const user = userResult.recordset[0];
  if (!user || !(await bcrypt.compare(oldPassword || "", user.PasswordHash))) {
    return res.status(400).json({ message: "Mật khẩu hiện tại không đúng." });
  }
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .input("PasswordHash", sql.NVarChar(255), passwordHash)
    .query("UPDATE Users SET PasswordHash=@PasswordHash WHERE UserId=@UserId");
  res.json({ message: "Đổi mật khẩu thành công." });
}));

module.exports = router;
