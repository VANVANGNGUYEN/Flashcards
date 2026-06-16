const express = require("express");
const { getPool } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get("/", asyncHandler(async (req, res) => {
  const type = req.query.type || "total";
  const column = type === "study" ? "studypoints" : type === "quiz" ? "quizpoints" : type === "game" ? "gamepoints" : "totalpoints";
  const pool = await getPool();
  const result = await pool.query(`
    SELECT u.userid AS "UserId",u.fullname AS "FullName",u.email AS "Email",u.avatarurl AS "AvatarUrl",
      COALESCE(p.totalpoints,0) AS "TotalPoints",COALESCE(p.studypoints,0) AS "StudyPoints",
      COALESCE(p.quizpoints,0) AS "QuizPoints",COALESCE(p.gamepoints,0) AS "GamePoints",
      COALESCE(p.${column},0) AS "RankValue"
    FROM users u LEFT JOIN userpoints p ON p.userid=u.userid
    ORDER BY "RankValue" DESC,u.userid ASC LIMIT 50`);
  res.json(result.rows);
}));

module.exports = router;
