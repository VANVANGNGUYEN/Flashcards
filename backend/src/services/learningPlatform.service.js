const { sql } = require("../config/db");
const { createNotification } = require("../utils/notifications");

async function ensureTodayMissions(pool, userId) {
  await pool.request().input("UserId", sql.Int, userId).query(`
    INSERT INTO UserMissionProgress(UserId,MissionId,MissionDate,TargetValue)
    SELECT @UserId,MissionId,CAST(GETDATE() AS date),TargetValue
    FROM DailyMissions m
    WHERE m.IsActive=1 AND NOT EXISTS(
      SELECT 1 FROM UserMissionProgress p
      WHERE p.UserId=@UserId AND p.MissionId=m.MissionId AND p.MissionDate=CAST(GETDATE() AS date)
    )`);
}

async function addPoints(pool, userId, points, column = "TotalPoints") {
  if (!points) return;
  const allowed = new Set(["TotalPoints", "StudyPoints", "QuizPoints", "GamePoints", "StreakBonus"]);
  const pointColumn = allowed.has(column) ? column : "TotalPoints";
  const updateSql = pointColumn === "TotalPoints"
    ? "TotalPoints=TotalPoints+@Points"
    : `${pointColumn}=${pointColumn}+@Points,TotalPoints=TotalPoints+@Points`;
  const insertColumns = pointColumn === "TotalPoints" ? "UserId,TotalPoints" : `UserId,TotalPoints,${pointColumn}`;
  const insertValues = pointColumn === "TotalPoints" ? "@UserId,@Points" : "@UserId,@Points,@Points";
  await pool.request().input("UserId", sql.Int, userId).input("Points", sql.Int, points).query(`
    IF OBJECT_ID(N'UserPoints',N'U') IS NOT NULL
    MERGE UserPoints t USING(SELECT @UserId UserId)s ON t.UserId=s.UserId
    WHEN MATCHED THEN UPDATE SET ${updateSql},UpdatedAt=GETDATE()
    WHEN NOT MATCHED THEN INSERT(${insertColumns}) VALUES(${insertValues});`);
}

async function updateMission(pool, userId, missionType, increment = 1) {
  if (!missionType || !increment) return [];
  await ensureTodayMissions(pool, userId);
  const result = await pool.request()
    .input("UserId", sql.Int, userId)
    .input("MissionType", sql.NVarChar(100), missionType)
    .input("Increment", sql.Int, Math.max(1, Number(increment) || 1))
    .query(`
      DECLARE @Completed TABLE(MissionId INT,MissionName NVARCHAR(200),RewardPoints INT);
      UPDATE p SET
        CurrentValue=CASE WHEN p.CurrentValue+@Increment>p.TargetValue THEN p.TargetValue ELSE p.CurrentValue+@Increment END,
        IsCompleted=CASE WHEN p.CurrentValue+@Increment>=p.TargetValue THEN 1 ELSE p.IsCompleted END,
        CompletedAt=CASE WHEN p.IsCompleted=0 AND p.CurrentValue+@Increment>=p.TargetValue THEN GETDATE() ELSE p.CompletedAt END,
        UpdatedAt=GETDATE()
      OUTPUT INSERTED.MissionId,m.MissionName,m.RewardPoints INTO @Completed
      FROM UserMissionProgress p JOIN DailyMissions m ON m.MissionId=p.MissionId
      WHERE p.UserId=@UserId AND p.MissionDate=CAST(GETDATE() AS date)
        AND m.MissionType=@MissionType AND m.IsActive=1 AND p.IsCompleted=0;
      SELECT * FROM @Completed;`);
  const completed = result.recordset.filter((item) => item.RewardPoints >= 0);
  for (const item of completed) {
    await addPoints(pool, userId, item.RewardPoints);
    await createNotification(pool, userId, "Hoàn thành nhiệm vụ", `Bạn đã hoàn thành: ${item.MissionName}.`, "success", "missions.html");
  }
  return completed;
}

async function checkBadges(pool, userId) {
  const metrics = await pool.request().input("UserId", sql.Int, userId).query(`
    SELECT
      (SELECT ISNULL(MAX(LongestStreak),0) FROM StudyStreaks WHERE UserId=@UserId) streak_days,
      (SELECT ISNULL(SUM(RememberedCards),0) FROM StudyProgress WHERE UserId=@UserId) cards_learned,
      (SELECT ISNULL(MAX(Score),0) FROM (
        SELECT Score FROM QuizResults WHERE UserId=@UserId
        UNION ALL SELECT Score FROM PracticeTests WHERE UserId=@UserId AND CompletedAt IS NOT NULL
      ) q) quiz_score,
      (SELECT COUNT(*) FROM GameResults WHERE UserId=@UserId) games_played,
      (SELECT COUNT(*) FROM FlashcardSets WHERE UserId=@UserId) sets_created,
      (SELECT COUNT(*) FROM UserMissionProgress WHERE UserId=@UserId AND IsCompleted=1) missions_completed`);
  const values = metrics.recordset[0];
  const badges = await pool.request().input("UserId", sql.Int, userId).query(`
    SELECT b.* FROM Badges b
    WHERE NOT EXISTS(SELECT 1 FROM UserBadges ub WHERE ub.UserId=@UserId AND ub.BadgeId=b.BadgeId)`);
  const earned = [];
  for (const badge of badges.recordset) {
    if (Number(values[badge.ConditionType] || 0) < Number(badge.ConditionValue || 0)) continue;
    await pool.request().input("UserId", sql.Int, userId).input("BadgeId", sql.Int, badge.BadgeId)
      .query("INSERT INTO UserBadges(UserId,BadgeId) VALUES(@UserId,@BadgeId)");
    await addPoints(pool, userId, 50);
    await createNotification(pool, userId, "Bạn vừa nhận huy hiệu", `Bạn vừa nhận huy hiệu: ${badge.Icon || ""} ${badge.BadgeName}.`, "success", "badges.html");
    earned.push(badge);
  }
  return earned;
}

module.exports = { ensureTodayMissions, updateMission, checkBadges, addPoints };
