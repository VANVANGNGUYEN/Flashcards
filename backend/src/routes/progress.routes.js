const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { updateStreak } = require("../services/smartLearning.service");
const { updateMission, checkBadges } = require("../services/learningPlatform.service");

const router = express.Router();
router.use(auth);

router.post("/", asyncHandler(async (req, res) => {
  const { setId, totalCards = 0, rememberedCards = 0, notRememberedCards = 0 } = req.body;
  const pool = await getPool();
  const result = await pool.query(`
    INSERT INTO studyprogress(userid,setid,totalcards,rememberedcards,notrememberedcards,laststudiedat)
    VALUES($1,$2,$3,$4,$5,NOW())
    ON CONFLICT(userid,setid) DO UPDATE SET
      totalcards=EXCLUDED.totalcards,
      rememberedcards=EXCLUDED.rememberedcards,
      notrememberedcards=EXCLUDED.notrememberedcards,
      laststudiedat=NOW()
    RETURNING progressid AS "ProgressId",userid AS "UserId",setid AS "SetId",totalcards AS "TotalCards",
      rememberedcards AS "RememberedCards",notrememberedcards AS "NotRememberedCards",laststudiedat AS "LastStudiedAt"`,
    [req.user.id, setId, totalCards, rememberedCards, notRememberedCards]);
  await pool.query("UPDATE flashcardsets SET studycount=studycount+1 WHERE setid=$1", [setId]);
  await pool.query(`
    INSERT INTO userpoints(userid,totalpoints,studypoints)
    VALUES($1,$2,$2)
    ON CONFLICT(userid) DO UPDATE SET totalpoints=userpoints.totalpoints+$2,studypoints=userpoints.studypoints+$2,updatedat=NOW()`,
    [req.user.id, rememberedCards]);
  await updateStreak(pool, req.user.id);
  await updateMission(pool, req.user.id, "study_cards", totalCards);
  await updateMission(pool, req.user.id, "review_cards", rememberedCards);
  await checkBadges(pool, req.user.id);
  res.json(result.rows[0]);
}));

router.get("/my", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT p.progressid AS "ProgressId",p.userid AS "UserId",p.setid AS "SetId",p.totalcards AS "TotalCards",
      p.rememberedcards AS "RememberedCards",p.notrememberedcards AS "NotRememberedCards",
      p.laststudiedat AS "LastStudiedAt",s.title AS "Title"
    FROM studyprogress p JOIN flashcardsets s ON s.setid=p.setid
    WHERE p.userid=$1 ORDER BY p.laststudiedat DESC`, [req.user.id]);
  res.json(result.rows);
}));

module.exports = router;
