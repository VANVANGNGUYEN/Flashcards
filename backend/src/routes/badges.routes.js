const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

router.get("/my", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id).query(`
    SELECT b.*,ub.EarnedAt,CAST(CASE WHEN ub.UserBadgeId IS NULL THEN 0 ELSE 1 END AS bit) IsEarned
    FROM Badges b LEFT JOIN UserBadges ub ON ub.BadgeId=b.BadgeId AND ub.UserId=@UserId
    ORDER BY IsEarned DESC,b.BadgeId`);
  res.json(result.recordset);
}));

router.post("/check", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const earned = await checkBadges(pool, req.user.id);
  res.json({ earned });
}));

module.exports = router;
