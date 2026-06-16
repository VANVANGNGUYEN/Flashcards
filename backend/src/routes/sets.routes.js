const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
const setSelect = `
  SELECT s.*, u.FullName AS AuthorName, c.CategoryName,
    (SELECT COUNT(*) FROM Flashcards f WHERE f.SetId = s.SetId) AS CardCount,
    CAST(CASE WHEN fav.FavoriteId IS NULL THEN 0 ELSE 1 END AS BIT) AS IsFavorite
  FROM FlashcardSets s
  JOIN Users u ON u.UserId = s.UserId
  LEFT JOIN Categories c ON c.CategoryId = s.CategoryId
  LEFT JOIN Favorites fav ON fav.SetId = s.SetId AND fav.UserId = @ViewerId
`;

function optionalViewer(req) {
  const jwt = require("jsonwebtoken");
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET || "flashcard_secret_key");
    return { id: user.id, isAdmin: user.role === "Admin" };
  } catch {
    return { id: 0, isAdmin: false };
  }
}

router.get("/search", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("ViewerId", sql.Int, optionalViewer(req).id)
    .input("Query", sql.NVarChar(200), `%${req.query.q || ""}%`)
    .query(`${setSelect} WHERE s.IsPublic = 1 AND s.IsHidden = 0 AND s.ApprovalStatus=N'Approved' AND s.Title LIKE @Query ORDER BY s.CreatedAt DESC`);
  res.json(result.recordset);
}));

router.get("/public", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("ViewerId", sql.Int, optionalViewer(req).id)
    .query(`${setSelect} WHERE s.IsPublic = 1 AND s.IsHidden = 0 AND s.ApprovalStatus=N'Approved' ORDER BY s.StudyCount DESC, s.CreatedAt DESC`);
  res.json(result.recordset);
}));

router.get("/my", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("ViewerId", sql.Int, req.user.id)
    .query(`${setSelect} WHERE s.UserId = @ViewerId ORDER BY s.CreatedAt DESC`);
  res.json(result.recordset);
}));

router.get("/meta/categories", asyncHandler(async (_req, res) => {
  const pool = await getPool();
  const result = await pool.request().query("SELECT * FROM Categories ORDER BY CategoryName");
  res.json(result.recordset);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const viewer = optionalViewer(req);
  const pool = await getPool();
  const request = pool.request()
    .input("ViewerId", sql.Int, viewer.id)
    .input("IsAdmin", sql.Bit, viewer.isAdmin)
    .input("SetId", sql.Int, req.params.id);
  const result = await request.query(`${setSelect} WHERE s.SetId = @SetId AND
    (s.UserId=@ViewerId OR @IsAdmin=1 OR (s.IsPublic=1 AND s.IsHidden=0 AND s.ApprovalStatus=N'Approved'))`);
  const set = result.recordset[0];
  if (!set) return res.status(404).json({ message: "Không tìm thấy bộ từ vựng." });
  await pool.request().input("SetId", sql.Int, req.params.id)
    .query("UPDATE FlashcardSets SET ViewCount = ViewCount + 1 WHERE SetId = @SetId");
  const cards = await pool.request().input("SetId", sql.Int, req.params.id)
    .query("SELECT * FROM Flashcards WHERE SetId = @SetId ORDER BY CardId");
  res.json({ ...set, cards: cards.recordset });
}));

router.post("/", auth, asyncHandler(async (req, res) => {
  const { title, description, categoryId, isPublic = true } = req.body;
  if (!title?.trim()) return res.status(400).json({ message: "Tên bộ từ vựng là bắt buộc." });
  const pool = await getPool();
  const result = await pool.request()
    .input("UserId", sql.Int, req.user.id)
    .input("CategoryId", sql.Int, categoryId || null)
    .input("Title", sql.NVarChar(200), title.trim())
    .input("Description", sql.NVarChar(500), description?.trim() || "")
    .input("IsPublic", sql.Bit, Boolean(isPublic))
    .input("ApprovalStatus", sql.NVarChar(20),
      Boolean(isPublic) && req.user.role !== "Admin" ? "Pending" : "Approved")
    .query(`
      INSERT INTO FlashcardSets (UserId, CategoryId, Title, Description, IsPublic, ApprovalStatus)
      OUTPUT INSERTED.*
      VALUES (@UserId, @CategoryId, @Title, @Description, @IsPublic, @ApprovalStatus)
    `);
  res.status(201).json(result.recordset[0]);
}));

router.post("/:id/clone", auth, asyncHandler(async (req, res) => {
  const sourceSetId = Number(req.params.id);
  if (!Number.isInteger(sourceSetId) || sourceSetId <= 0) {
    return res.status(400).json({ message: "SetId không hợp lệ." });
  }
  const pool = await getPool();
  const sourceResult = await pool.request()
    .input("SetId", sql.Int, sourceSetId)
    .input("UserId", sql.Int, req.user.id)
    .query(`
      SELECT SetId FROM FlashcardSets
      WHERE SetId=@SetId AND IsPublic=1 AND IsHidden=0 AND ApprovalStatus=N'Approved' AND UserId<>@UserId
    `);
  if (!sourceResult.recordset[0]) {
    return res.status(400).json({
      message: "Chỉ có thể sao chép list công khai của người dùng khác."
    });
  }

  const result = await pool.request()
    .input("SourceSetId", sql.Int, sourceSetId)
    .input("UserId", sql.Int, req.user.id)
    .query(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      DECLARE @NewSet TABLE(SetId INT);

      INSERT INTO FlashcardSets(
        UserId,CategoryId,Title,Description,IsPublic,CloneFromSetId
      )
      OUTPUT INSERTED.SetId INTO @NewSet(SetId)
      SELECT @UserId,CategoryId,N'Bản sao - '+Title,Description,0,SetId
      FROM FlashcardSets
      WHERE SetId=@SourceSetId AND IsPublic=1 AND IsHidden=0 AND ApprovalStatus=N'Approved' AND UserId<>@UserId;

      DECLARE @NewSetId INT=(SELECT TOP 1 SetId FROM @NewSet);
      IF @NewSetId IS NULL
      BEGIN
        ROLLBACK TRANSACTION;
        THROW 50001,N'Không thể sao chép list này.',1;
      END

      INSERT INTO Flashcards(
        SetId,Term,Definition,Example,ExampleMeaning,Pronunciation,PartOfSpeech,ImageUrl
      )
      SELECT @NewSetId,Term,Definition,Example,ExampleMeaning,Pronunciation,PartOfSpeech,ImageUrl
      FROM Flashcards WHERE SetId=@SourceSetId;

      COMMIT TRANSACTION;
      SELECT @NewSetId newSetId;
    `);
  res.status(201).json({
    message: "Clone list thành công",
    newSetId: result.recordset[0].newSetId
  });
}));

router.put("/:id", auth, asyncHandler(async (req, res) => {
  const { title, description, categoryId, isPublic } = req.body;
  const pool = await getPool();
  const result = await pool.request()
    .input("SetId", sql.Int, req.params.id)
    .input("UserId", sql.Int, req.user.id)
    .input("CategoryId", sql.Int, categoryId || null)
    .input("Title", sql.NVarChar(200), title?.trim())
    .input("Description", sql.NVarChar(500), description?.trim() || "")
    .input("IsPublic", sql.Bit, Boolean(isPublic))
    .query(`
      UPDATE FlashcardSets SET Title=@Title, Description=@Description,
        CategoryId=@CategoryId, IsPublic=@IsPublic,
        ApprovalStatus=CASE WHEN @IsPublic=1 THEN N'Pending' ELSE N'Approved' END,
        RejectionReason=NULL
      OUTPUT INSERTED.*
      WHERE SetId=@SetId AND UserId=@UserId
    `);
  if (!result.recordset[0]) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền sửa." });
  res.json(result.recordset[0]);
}));

router.delete("/:id", auth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .input("SetId", sql.Int, req.params.id)
    .input("UserId", sql.Int, req.user.id)
    .query("DELETE FROM FlashcardSets WHERE SetId=@SetId AND UserId=@UserId");
  if (!result.rowsAffected[0]) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền xóa." });
  res.json({ message: "Đã xóa bộ từ vựng." });
}));

module.exports = router;
