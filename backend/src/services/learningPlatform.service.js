const { createNotification } = require("../utils/notifications");

async function ensureTodayMissions(pool, userId) {
  await pool.query(`
    INSERT INTO usermissionprogress(userid,missionid,missiondate,targetvalue)
    SELECT $1,missionid,CURRENT_DATE,targetvalue
    FROM dailymissions m
    WHERE m.isactive=true
      AND NOT EXISTS(
        SELECT 1 FROM usermissionprogress p
        WHERE p.userid=$1 AND p.missionid=m.missionid AND p.missiondate=CURRENT_DATE
      )`, [userId]);
}

async function addPoints(pool, userId, points, column = "totalpoints") {
  if (!points) return;
  const allowed = new Set(["totalpoints", "studypoints", "quizpoints", "gamepoints", "streakbonus"]);
  const col = allowed.has(String(column).toLowerCase()) ? String(column).toLowerCase() : "totalpoints";
  if (col === "totalpoints") {
    await pool.query(`
      INSERT INTO userpoints(userid,totalpoints)
      VALUES($1,$2)
      ON CONFLICT(userid) DO UPDATE SET
        totalpoints=userpoints.totalpoints+EXCLUDED.totalpoints,
        updatedat=NOW()`, [userId, points]);
    return;
  }

  await pool.query(`
    INSERT INTO userpoints(userid,totalpoints,${col})
    VALUES($1,$2,$2)
    ON CONFLICT(userid) DO UPDATE SET
      ${col}=userpoints.${col}+EXCLUDED.${col},
      totalpoints=userpoints.totalpoints+EXCLUDED.totalpoints,
      updatedat=NOW()`, [userId, points]);
}

async function updateMission(pool, userId, missionType, increment = 1) {
  if (!missionType || !increment) return [];
  await ensureTodayMissions(pool, userId);
  const result = await pool.query(`
    WITH updated AS (
      UPDATE usermissionprogress p SET
        currentvalue=LEAST(p.currentvalue+$3,p.targetvalue),
        iscompleted=CASE WHEN p.currentvalue+$3>=p.targetvalue THEN true ELSE p.iscompleted END,
        completedat=CASE WHEN p.iscompleted=false AND p.currentvalue+$3>=p.targetvalue THEN NOW() ELSE p.completedat END,
        updatedat=NOW()
      FROM dailymissions m
      WHERE p.missionid=m.missionid
        AND p.userid=$1 AND p.missiondate=CURRENT_DATE
        AND m.missiontype=$2 AND m.isactive=true AND p.iscompleted=false
      RETURNING m.missionid AS "MissionId",m.missionname AS "MissionName",m.rewardpoints AS "RewardPoints"
    ) SELECT * FROM updated`,
    [userId, missionType, Math.max(1, Number(increment) || 1)]
  );
  for (const item of result.rows) {
    await addPoints(pool, userId, item.RewardPoints || 0);
    await createNotification(pool, userId, "Hoàn thành nhiệm vụ", `Bạn đã hoàn thành: ${item.MissionName}.`, "success", "missions.html");
  }
  return result.rows;
}

async function checkBadges(pool, userId) {
  const metrics = await pool.query(`
    SELECT
      COALESCE((SELECT MAX(longeststreak) FROM studystreaks WHERE userid=$1),0) AS streak_days,
      COALESCE((SELECT SUM(rememberedcards) FROM studyprogress WHERE userid=$1),0) AS cards_learned,
      COALESCE((SELECT MAX(score) FROM (
        SELECT score FROM quizresults WHERE userid=$1
        UNION ALL SELECT score FROM practicetests WHERE userid=$1 AND completedat IS NOT NULL
      ) q),0) AS quiz_score,
      COALESCE((SELECT COUNT(*) FROM gameresults WHERE userid=$1),0) AS games_played,
      COALESCE((SELECT COUNT(*) FROM flashcardsets WHERE userid=$1),0) AS sets_created,
      COALESCE((SELECT COUNT(*) FROM usermissionprogress WHERE userid=$1 AND iscompleted=true),0) AS missions_completed`,
    [userId]
  );
  const values = metrics.rows[0];
  const badges = await pool.query(`
    SELECT badgeid AS "BadgeId", badgecode AS "BadgeCode", badgename AS "BadgeName",
      description AS "Description", icon AS "Icon", conditiontype AS "ConditionType",
      conditionvalue AS "ConditionValue"
    FROM badges b
    WHERE NOT EXISTS(SELECT 1 FROM userbadges ub WHERE ub.userid=$1 AND ub.badgeid=b.badgeid)`,
    [userId]
  );
  const earned = [];
  for (const badge of badges.rows) {
    if (Number(values[badge.ConditionType] || 0) < Number(badge.ConditionValue || 0)) continue;
    await pool.query("INSERT INTO userbadges(userid,badgeid) VALUES($1,$2)", [userId, badge.BadgeId]);
    await addPoints(pool, userId, 50);
    await createNotification(pool, userId, "Bạn vừa nhận huy hiệu", `Bạn vừa nhận huy hiệu: ${badge.Icon || ""} ${badge.BadgeName}.`, "success", "badges.html");
    earned.push(badge);
  }
  return earned;
}

module.exports = { ensureTodayMissions, updateMission, checkBadges, addPoints };
