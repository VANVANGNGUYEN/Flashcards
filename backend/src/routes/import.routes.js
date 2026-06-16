const express = require("express");
const multer = require("multer");
const csvParser = require("csv-parser");
const ExcelJS = require("exceljs");
const { Readable } = require("stream");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }
});

const columns = [
  "Term", "Definition", "Example", "ExampleMeaning",
  "Pronunciation", "PartOfSpeech", "ImageUrl"
];

function normalizeRow(row) {
  const normalized = {};
  Object.entries(row).forEach(([key, value]) => {
    normalized[String(key).replace(/^\uFEFF/, "").trim().toLowerCase()] =
      value == null ? "" : String(value).trim();
  });
  return {
    term: normalized.term || "",
    definition: normalized.definition || "",
    example: normalized.example || "",
    exampleMeaning: normalized.examplemeaning || "",
    pronunciation: normalized.pronunciation || "",
    partOfSpeech: normalized.partofspeech || "",
    imageUrl: normalized.imageurl || ""
  };
}

function cellText(value) {
  if (value == null) return "";
  if (typeof value !== "object") return String(value);
  if (Array.isArray(value.richText)) return value.richText.map((part) => part.text || "").join("");
  if (value.text) return String(value.text);
  if (value.result != null) return String(value.result);
  return String(value);
}

function parseCsv(buffer) {
  return new Promise((resolve, reject) => {
    const rows = [];
    Readable.from(buffer)
      .pipe(csvParser())
      .on("data", (row) => rows.push(row))
      .on("end", () => resolve(rows))
      .on("error", reject);
  });
}

async function parseExcel(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];
  const headers = sheet.getRow(1).values.slice(1).map((value) => cellText(value).trim());
  const rows = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const values = row.values.slice(1);
    const item = {};
    headers.forEach((header, index) => { item[header] = cellText(values[index]); });
    rows.push(item);
  });
  return rows;
}

router.get("/template", (_req, res) => {
  res.json({
    columns,
    sample: {
      Term: "improve",
      Definition: "cải thiện",
      Example: "Regular practice will improve your fluency.",
      ExampleMeaning: "Việc luyện tập thường xuyên sẽ cải thiện sự lưu loát của bạn.",
      Pronunciation: "/ɪmˈpruːv/",
      PartOfSpeech: "verb",
      ImageUrl: ""
    }
  });
});

router.post("/cards/:setId", auth, upload.single("file"), asyncHandler(async (req, res) => {
  const setId = Number(req.params.setId);
  if (!Number.isInteger(setId) || setId <= 0) {
    return res.status(400).json({ message: "SetId không hợp lệ." });
  }
  if (!req.file) return res.status(400).json({ message: "Vui lòng chọn file CSV hoặc Excel." });
  if (!/\.(csv|xlsx)$/i.test(req.file.originalname)) {
    return res.status(400).json({ message: "Chỉ hỗ trợ file CSV hoặc XLSX." });
  }

  const pool = await getPool();
  const ownedSet = await pool.query("SELECT setid FROM flashcardsets WHERE setid=$1 AND userid=$2", [setId, req.user.id]);
  if (!ownedSet.rows[0]) {
    return res.status(403).json({ message: "Bạn không có quyền import vào list này." });
  }

  let rows;
  try {
    rows = /\.csv$/i.test(req.file.originalname)
      ? await parseCsv(req.file.buffer)
      : await parseExcel(req.file.buffer);
  } catch {
    return res.status(400).json({ message: "Không thể đọc file. Hãy kiểm tra định dạng CSV/Excel." });
  }
  const errors = [];
  const warnings = [];
  let successRows = 0;

  for (let index = 0; index < rows.length; index += 1) {
    const card = normalizeRow(rows[index]);
    const rowNumber = index + 2;
    if (!card.term) {
      errors.push({ row: rowNumber, reason: "Term không được để trống" });
      continue;
    }
    if (!card.definition) {
      errors.push({ row: rowNumber, reason: "Definition không được để trống" });
      continue;
    }
    if (card.example && !card.exampleMeaning) {
      warnings.push({ row: rowNumber, reason: "Có Example nhưng chưa có ExampleMeaning" });
    }

    await pool.query(`
      INSERT INTO flashcards(setid,term,definition,example,examplemeaning,pronunciation,partofspeech,imageurl)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [setId, card.term, card.definition, card.example, card.exampleMeaning, card.pronunciation, card.partOfSpeech, card.imageUrl]);
    successRows += 1;
  }

  await pool.query(`
    INSERT INTO importlogs(userid,setid,filename,totalrows,successrows,failedrows)
    VALUES($1,$2,$3,$4,$5,$6)`,
    [req.user.id, setId, req.file.originalname, rows.length, successRows, errors.length]);

  res.json({
    message: "Import hoàn tất",
    totalRows: rows.length,
    successRows,
    failedRows: errors.length,
    errors,
    warnings
  });
}));

module.exports = router;
