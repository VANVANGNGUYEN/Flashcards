const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

router.get("/my", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT b.badgeid AS "BadgeId",b.badgecode AS "BadgeCode",b.badgename AS "BadgeName",
      b.description AS "Description",b.icon AS "Icon",b.conditiontype AS "ConditionType",
      b.conditionvalue AS "ConditionValue",ub.earnedat AS "EarnedAt",
      (ub.userbadgeid IS NOT NULL) AS "IsEarned"
    FROM badges b LEFT JOIN userbadges ub ON ub.badgeid=b.badgeid AND ub.userid=$1
    ORDER BY "IsEarned" DESC,b.badgeid`, [req.user.id]);
  res.json(result.rows);
}));

router.post("/check", asyncHandler(async (req, res) => {
  const pool = await getPool();
  res.json({ earned: await checkBadges(pool, req.user.id) });
}));

module.exports = router;
