const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { ensureTodayMissions, updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

router.get("/today", asyncHandler(async (req, res) => {
  const pool = await getPool();
  await ensureTodayMissions(pool, req.user.id);
  const result = await pool.request().input("UserId", sql.Int, req.user.id).query(`
    SELECT m.MissionId,m.MissionCode,m.MissionName,m.Description,m.MissionType,m.RewardPoints,
      p.CurrentValue,p.TargetValue,p.IsCompleted,p.CompletedAt
    FROM UserMissionProgress p JOIN DailyMissions m ON m.MissionId=p.MissionId
    WHERE p.UserId=@UserId AND p.MissionDate=CAST(GETDATE() AS date) AND m.IsActive=1
    ORDER BY m.MissionId`);
  res.json(result.recordset);
}));

router.post("/update", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const completed = await updateMission(pool, req.user.id, req.body.missionType, req.body.increment || 1);
  const badges = await checkBadges(pool, req.user.id);
  res.json({ completedMissions: completed, earnedBadges: badges });
}));

router.get("/history", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id).query(`
    SELECT TOP 200 p.MissionDate,m.MissionName,m.MissionType,p.CurrentValue,p.TargetValue,p.IsCompleted,p.CompletedAt
    FROM UserMissionProgress p JOIN DailyMissions m ON m.MissionId=p.MissionId
    WHERE p.UserId=@UserId AND p.MissionDate>=DATEADD(DAY,-30,CAST(GETDATE() AS date))
    ORDER BY p.MissionDate DESC,m.MissionId`);
  res.json(result.recordset);
}));

module.exports = router;
