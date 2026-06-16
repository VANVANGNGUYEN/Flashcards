const express = require("express");
const bcrypt = require("bcryptjs");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(auth);

router.get("/me", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT u.userid AS "UserId",u.fullname AS "FullName",u.email AS "Email",u.role AS "Role",u.status AS "Status",
      u.avatarurl AS "AvatarUrl",u.createdat AS "CreatedAt",
      (SELECT COUNT(*)::int FROM flashcardsets WHERE userid=u.userid) AS "totalSets",
      (SELECT COUNT(*)::int FROM flashcards f JOIN flashcardsets s ON s.setid=f.setid WHERE s.userid=u.userid) AS "totalCards",
      (SELECT COUNT(*)::int FROM gameresults WHERE userid=u.userid) AS "totalGamePlayed",
      (SELECT COUNT(*)::int FROM quizresults WHERE userid=u.userid) AS "totalQuizTaken",
      COALESCE((SELECT totalpoints FROM userpoints WHERE userid=u.userid),0) AS "totalPoints",
      COALESCE((SELECT currentstreak FROM studystreaks WHERE userid=u.userid),0) AS "currentStreak",
      COALESCE((SELECT longeststreak FROM studystreaks WHERE userid=u.userid),0) AS "longestStreak",
      COALESCE((SELECT SUM(rememberedcards)::int FROM studyprogress WHERE userid=u.userid),0) AS "rememberedCards",
      (SELECT COUNT(*)::int FROM usercardmemory WHERE userid=u.userid AND isdifficult=true) AS "difficultCards"
    FROM users u WHERE u.userid=$1`, [req.user.id]);
  res.json(result.rows[0]);
}));

router.put("/me", asyncHandler(async (req, res) => {
  const fullName = req.body.fullName?.trim();
  if (!fullName) return res.status(400).json({ message: "Họ tên là bắt buộc." });
  const pool = await getPool();
  const result = await pool.query(`
    UPDATE users SET fullname=$1,avatarurl=$2 WHERE userid=$3
    RETURNING userid AS "UserId",fullname AS "FullName",email AS "Email",role AS "Role",status AS "Status",avatarurl AS "AvatarUrl"`,
    [fullName, req.body.avatarUrl?.trim() || null, req.user.id]);
  res.json(result.rows[0]);
}));

router.put("/change-password", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const user = await pool.query("SELECT passwordhash FROM users WHERE userid=$1", [req.user.id]);
  if (!user.rows[0] || !(await bcrypt.compare(req.body.oldPassword || "", user.rows[0].passwordhash))) {
    return res.status(400).json({ message: "Mật khẩu hiện tại không đúng." });
  }
  const passwordHash = await bcrypt.hash(req.body.newPassword || "", 10);
  await pool.query("UPDATE users SET passwordhash=$1 WHERE userid=$2", [passwordHash, req.user.id]);
  res.json({ message: "Đã đổi mật khẩu." });
}));

module.exports = router;
