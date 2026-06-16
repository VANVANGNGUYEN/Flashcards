const express = require("express");
const { getPool, sql } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

function getLimit(value) {
  const limit = Number(value || 20);
  return Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 20;
}

router.get("/points", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("Limit", sql.Int, getLimit(req.query.limit))
    .query(`
      SELECT TOP (@Limit)
        ROW_NUMBER() OVER(ORDER BY ISNULL(p.TotalPoints,0) DESC,u.UserId) rank,
        u.UserId,u.FullName,u.AvatarUrl,
        ISNULL(p.TotalPoints,0) TotalPoints,
        ISNULL(p.GamePoints,0) GamePoints,
        ISNULL(p.QuizPoints,0) QuizPoints,
        ISNULL(p.StudyPoints,0) StudyPoints
      FROM Users u LEFT JOIN UserPoints p ON p.UserId=u.UserId
      WHERE u.Status=N'Active'
      ORDER BY TotalPoints DESC,u.UserId
    `);
  res.json(result.recordset);
}));

router.get("/streak", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("Limit", sql.Int, getLimit(req.query.limit))
    .query(`
      SELECT TOP (@Limit)
        ROW_NUMBER() OVER(ORDER BY ISNULL(s.LongestStreak,0) DESC,ISNULL(s.CurrentStreak,0) DESC,u.UserId) rank,
        u.UserId,u.FullName,u.AvatarUrl,
        ISNULL(s.CurrentStreak,0) CurrentStreak,
        ISNULL(s.LongestStreak,0) LongestStreak,
        ISNULL(p.TotalPoints,0) TotalPoints
      FROM Users u
      LEFT JOIN StudyStreaks s ON s.UserId=u.UserId
      LEFT JOIN UserPoints p ON p.UserId=u.UserId
      WHERE u.Status=N'Active'
      ORDER BY LongestStreak DESC,CurrentStreak DESC,u.UserId
    `);
  res.json(result.recordset);
}));

router.get("/games", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("Limit", sql.Int, getLimit(req.query.limit))
    .query(`
      SELECT TOP (@Limit)
        ROW_NUMBER() OVER(ORDER BY ISNULL(p.GamePoints,0) DESC,u.UserId) rank,
        u.UserId,u.FullName,u.AvatarUrl,
        ISNULL(p.GamePoints,0) GamePoints,
        ISNULL(p.TotalPoints,0) TotalPoints,
        ISNULL((SELECT COUNT(*) FROM GameResults g WHERE g.UserId=u.UserId),0) GamesPlayed
      FROM Users u LEFT JOIN UserPoints p ON p.UserId=u.UserId
      WHERE u.Status=N'Active'
      ORDER BY GamePoints DESC,u.UserId
    `);
  res.json(result.recordset);
}));

module.exports = router;
