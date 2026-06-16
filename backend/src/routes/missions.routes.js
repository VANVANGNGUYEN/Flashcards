const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { ensureTodayMissions, updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

router.get("/today", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await ensureTodayMissions(pool, req.user.id);
  const result = await pool.query(`
    SELECT m.missionid AS "MissionId",m.missioncode AS "MissionCode",m.missionname AS "MissionName",
      m.description AS "Description",m.missiontype AS "MissionType",m.rewardpoints AS "RewardPoints",
      p.currentvalue AS "CurrentValue",p.targetvalue AS "TargetValue",p.iscompleted AS "IsCompleted",p.completedat AS "CompletedAt"
    FROM usermissionprogress p JOIN dailymissions m ON m.missionid=p.missionid
    WHERE p.userid=$1 AND p.missiondate=CURRENT_DATE AND m.isactive=true ORDER BY m.missionid`, [req.user.id]);
  res.json(result.rows);
}));

router.post("/update", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const completed = await updateMission(pool, req.user.id, req.body.missionType, req.body.increment || 1);
  const badges = await checkBadges(pool, req.user.id);
  res.json({ completedMissions: completed, earnedBadges: badges });
}));

router.get("/history", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT p.missiondate AS "MissionDate",m.missionname AS "MissionName",m.missiontype AS "MissionType",
      p.currentvalue AS "CurrentValue",p.targetvalue AS "TargetValue",p.iscompleted AS "IsCompleted",p.completedat AS "CompletedAt"
    FROM usermissionprogress p JOIN dailymissions m ON m.missionid=p.missionid
    WHERE p.userid=$1 AND p.missiondate>=CURRENT_DATE-INTERVAL '30 days'
    ORDER BY p.missiondate DESC,m.missionid LIMIT 200`, [req.user.id]);
  res.json(result.rows);
}));

module.exports = router;
