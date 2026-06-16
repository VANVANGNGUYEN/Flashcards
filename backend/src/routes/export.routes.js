const express = require("express");
const jwt = require("jsonwebtoken");
const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const { getPool, sql } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

function viewer(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try { return jwt.verify(token, process.env.JWT_SECRET || "flashcard_secret_key"); } catch { return null; }
}

function csvCell(value) {
  return `"${String(value || "").replace(/"/g, '""')}"`;
}

async function loadSet(req) {
  const user = viewer(req);
  const pool = await getPool();
  const result = await pool.request()
    .input("SetId", sql.Int, req.params.setId)
    .input("ViewerId", sql.Int, user?.id || 0)
    .input("IsAdmin", sql.Bit, user?.role === "Admin")
    .query(`
      SELECT s.SetId,s.UserId,s.Title,s.Description,u.FullName AuthorName
      FROM FlashcardSets s JOIN Users u ON u.UserId=s.UserId
      WHERE s.SetId=@SetId AND
        (s.UserId=@ViewerId OR @IsAdmin=1 OR
         (s.IsPublic=1 AND s.IsHidden=0 AND s.ApprovalStatus=N'Approved'));
      SELECT CardId,Term,Definition,Pronunciation,PartOfSpeech,Example,ExampleMeaning
      FROM Flashcards WHERE SetId=@SetId ORDER BY CardId`);
  return { pool, user, set: result.recordsets[0][0], cards: result.recordsets[1] };
}

async function logExport(pool, user, setId, type) {
  if (!user) return;
  await pool.request().input("UserId", sql.Int, user.id).input("SetId", sql.Int, setId)
    .input("Type", sql.NVarChar(20), type)
    .query("INSERT ExportLogs(UserId,SetId,ExportType) VALUES(@UserId,@SetId,@Type)");
}

router.get("/set/:setId/csv", asyncHandler(async (req, res) => {
  const data = await loadSet(req);
  if (!data.set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền xuất." });
  await logExport(data.pool, data.user, data.set.SetId, "csv");
  const headers = ["Term", "Definition", "Pronunciation", "PartOfSpeech", "Example", "ExampleMeaning"];
  const rows = data.cards.map((card) => headers.map((key) => csvCell(card[key])).join(","));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="flashcards-${data.set.SetId}.csv"`);
  res.send(`\uFEFF${headers.join(",")}\r\n${rows.join("\r\n")}`);
}));

router.get("/set/:setId/excel", asyncHandler(async (req, res) => {
  const data = await loadSet(req);
  if (!data.set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền xuất." });
  await logExport(data.pool, data.user, data.set.SetId, "excel");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Flashcards");
  sheet.columns = [
    ["Từ vựng", "Term", 24], ["Nghĩa", "Definition", 34], ["Phiên âm", "Pronunciation", 18],
    ["Loại từ", "PartOfSpeech", 16], ["Ví dụ", "Example", 42], ["Nghĩa ví dụ", "ExampleMeaning", 42]
  ].map(([header, key, width]) => ({ header, key, width }));
  sheet.addRows(data.cards);
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="flashcards-${data.set.SetId}.xlsx"`);
  await workbook.xlsx.write(res);
  res.end();
}));

router.get("/set/:setId/pdf", asyncHandler(async (req, res) => {
  const data = await loadSet(req);
  if (!data.set) return res.status(404).json({ message: "Không tìm thấy bộ từ hoặc bạn không có quyền xuất." });
  await logExport(data.pool, data.user, data.set.SetId, "pdf");
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="flashcards-${data.set.SetId}.pdf"`);
  const document = new PDFDocument({ margin: 48, size: "A4" });
  const fontPath = path.join(process.env.WINDIR || "C:\\Windows", "Fonts", "arial.ttf");
  if (fs.existsSync(fontPath)) document.font(fontPath);
  document.pipe(res);
  document.fontSize(20).text(data.set.Title);
  document.moveDown(0.3).fontSize(10).fillColor("#64748b")
    .text(`Tác giả: ${data.set.AuthorName} | ${data.cards.length} từ`);
  document.moveDown();
  data.cards.forEach((card, index) => {
    document.fillColor("#0f172a").fontSize(13).text(`${index + 1}. ${card.Term}`, { continued: true });
    if (card.Pronunciation) document.fillColor("#64748b").text(`  ${card.Pronunciation}`);
    else document.text("");
    document.fillColor("#334155").fontSize(11).text(card.Definition);
    if (card.Example) document.fillColor("#475569").fontSize(9).text(`Ví dụ: ${card.Example}`);
    if (card.ExampleMeaning) document.text(`Nghĩa: ${card.ExampleMeaning}`);
    document.moveDown(0.7);
  });
  document.end();
}));

module.exports = router;
