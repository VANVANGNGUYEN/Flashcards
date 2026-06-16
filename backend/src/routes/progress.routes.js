const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateStreak } = require("../services/smartLearning.service");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

router.post("/", asyncHandler(async (req, res) => {
  const { setId, totalCards, rememberedCards, notRememberedCards } = req.body;
  const pool = await getPool();
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id).input("SetId", sql.Int, setId)
    .input("TotalCards", sql.Int, totalCards || 0).input("RememberedCards", sql.Int, rememberedCards || 0)
    .input("NotRememberedCards", sql.Int, notRememberedCards || 0)
    .query(`
      MERGE StudyProgress AS target
      USING (SELECT @UserId UserId, @SetId SetId) AS source
      ON target.UserId=source.UserId AND target.SetId=source.SetId
      WHEN MATCHED THEN UPDATE SET TotalCards=@TotalCards,RememberedCards=@RememberedCards,
        NotRememberedCards=@NotRememberedCards,LastStudiedAt=GETDATE()
      WHEN NOT MATCHED THEN INSERT(UserId,SetId,TotalCards,RememberedCards,NotRememberedCards)
        VALUES(@UserId,@SetId,@TotalCards,@RememberedCards,@NotRememberedCards)
      OUTPUT INSERTED.*;
      UPDATE FlashcardSets SET StudyCount=StudyCount+1 WHERE SetId=@SetId;
      IF OBJECT_ID(N'UserPoints',N'U') IS NOT NULL
      BEGIN
        MERGE UserPoints AS target
        USING (SELECT @UserId UserId) AS source ON target.UserId=source.UserId
        WHEN MATCHED THEN UPDATE SET
          StudyPoints=target.StudyPoints+@RememberedCards,
          TotalPoints=target.TotalPoints+@RememberedCards,
          UpdatedAt=GETDATE()
        WHEN NOT MATCHED THEN INSERT(UserId,TotalPoints,StudyPoints)
          VALUES(@UserId,@RememberedCards,@RememberedCards);
      END
    `);
  await updateStreak(pool, req.user.id);
  await updateMission(pool, req.user.id, "study_cards", totalCards || 0);
  await updateMission(pool, req.user.id, "review_cards", rememberedCards || 0);
  await checkBadges(pool, req.user.id);
  res.json(result.recordset[0]);
}));

router.get("/my", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id)
    .query(`SELECT p.*,s.Title FROM StudyProgress p JOIN FlashcardSets s ON s.SetId=p.SetId
      WHERE p.UserId=@UserId ORDER BY p.LastStudiedAt DESC`);
  res.json(result.recordset);
}));

module.exports = router;
