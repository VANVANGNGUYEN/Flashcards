require("dotenv").config();

const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function upsertUser(fullName, email, passwordHash, role) {
  const result = await pool.query(`
    INSERT INTO users(fullname,email,passwordhash,role,status)
    VALUES($1,$2,$3,$4,'Active')
    ON CONFLICT(email) DO UPDATE SET
      fullname=EXCLUDED.fullname,
      passwordhash=EXCLUDED.passwordhash,
      role=EXCLUDED.role,
      status='Active'
    RETURNING userid`, [fullName, email, passwordHash, role]);
  return result.rows[0].userid;
}

async function upsertCategory(name, description) {
  const result = await pool.query(`
    INSERT INTO categories(categoryname,description)
    VALUES($1,$2)
    ON CONFLICT(categoryname) DO UPDATE SET description=EXCLUDED.description
    RETURNING categoryid`, [name, description]);
  return result.rows[0].categoryid;
}

async function upsertSet(values) {
  const existing = await pool.query("SELECT setid FROM flashcardsets WHERE title=$1 LIMIT 1", [values.title]);
  if (existing.rows[0]) return existing.rows[0].setid;
  const result = await pool.query(`
    INSERT INTO flashcardsets(userid,categoryid,title,description,ispublic,studycount,viewcount,approvalstatus)
    VALUES($1,$2,$3,$4,true,$5,$6,'Approved')
    RETURNING setid`, [
    values.userId,
    values.categoryId,
    values.title,
    values.description,
    values.studyCount,
    values.viewCount
  ]);
  return result.rows[0].setid;
}

async function insertCard(card) {
  await pool.query(`
    INSERT INTO flashcards(setid,term,definition,example,examplemeaning,pronunciation,partofspeech,imageurl)
    SELECT $1,$2::varchar,$3,$4,$5,$6,$7,$8
    WHERE NOT EXISTS(
      SELECT 1 FROM flashcards WHERE setid=$1 AND lower(term)=lower($2::text)
    )`, [
    card.setId,
    card.term,
    card.definition,
    card.example,
    card.exampleMeaning,
    card.pronunciation,
    card.partOfSpeech,
    card.imageUrl
  ]);
}

async function seedBadgesAndMissions() {
  const badges = [
    ["streak_3", "Học 3 ngày liên tiếp", "Duy trì streak học tập 3 ngày.", "🔥", "streak_days", 3],
    ["streak_7", "Học 7 ngày liên tiếp", "Duy trì streak học tập 7 ngày.", "🔥", "streak_days", 7],
    ["cards_50", "Học 50 từ", "Hoàn thành học 50 flashcard.", "📚", "cards_learned", 50],
    ["cards_100", "Học 100 từ", "Hoàn thành học 100 flashcard.", "📚", "cards_learned", 100],
    ["quiz_90", "Quiz đạt 90 điểm", "Đạt ít nhất 90 điểm trong một bài quiz.", "🎯", "quiz_score", 90],
    ["games_10", "Chơi 10 game", "Hoàn thành 10 lượt chơi.", "🎮", "games_played", 10],
    ["sets_5", "Tạo 5 list", "Tạo 5 bộ từ vựng.", "📝", "sets_created", 5],
    ["missions_7", "Hoàn thành 7 nhiệm vụ", "Hoàn thành 7 nhiệm vụ hằng ngày.", "✅", "missions_completed", 7]
  ];
  for (const badge of badges) {
    await pool.query(`
      INSERT INTO badges(badgecode,badgename,description,icon,conditiontype,conditionvalue)
      VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(badgecode) DO NOTHING`, badge);
  }

  const missions = [
    ["study_10", "Học 10 từ mới", "Hoàn thành một lượt học có ít nhất 10 thẻ.", "study_cards", 10, 20],
    ["review_15", "Ôn 15 từ", "Ôn lại 15 flashcard trong ngày.", "review_cards", 15, 20],
    ["quiz_1", "Hoàn thành 1 quiz", "Làm ít nhất một bài quiz.", "complete_quiz", 1, 25],
    ["game_1", "Chơi 1 game", "Hoàn thành một lượt chơi từ vựng.", "play_game", 1, 15],
    ["create_3", "Tạo 3 flashcard mới", "Thêm 3 flashcard vào bộ từ của bạn.", "create_cards", 3, 30]
  ];
  for (const mission of missions) {
    await pool.query(`
      INSERT INTO dailymissions(missioncode,missionname,description,missiontype,targetvalue,rewardpoints)
      VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(missioncode) DO NOTHING`, mission);
  }
}

async function seed() {
  const passwordHash = await bcrypt.hash("123456", 10);
  const adminId = await upsertUser("Quản trị viên", "admin@gmail.com", passwordHash, "Admin");
  const userId = await upsertUser("Nguyễn Minh Anh", "user@gmail.com", passwordHash, "User");

  const toeicId = await upsertCategory("TOEIC", "Từ vựng luyện thi TOEIC");
  const ieltsId = await upsertCategory("IELTS", "Từ vựng luyện thi IELTS");
  const speakingId = await upsertCategory("Giao tiếp", "Tiếng Anh giao tiếp hằng ngày");
  await upsertCategory("Công nghệ", "Từ vựng trong lĩnh vực công nghệ");
  await upsertCategory("Du lịch", "Từ vựng dùng khi đi du lịch");

  const officeId = await upsertSet({
    userId: adminId,
    categoryId: toeicId,
    title: "Từ vựng tiếng Anh văn phòng",
    description: "Những từ thiết yếu trong môi trường công sở hiện đại.",
    studyCount: 284,
    viewCount: 1350
  });
  const basicId = await upsertSet({
    userId,
    categoryId: speakingId,
    title: "Từ vựng tiếng Anh giao tiếp cơ bản",
    description: "Bắt đầu các cuộc trò chuyện tự nhiên và tự tin hơn.",
    studyCount: 196,
    viewCount: 980
  });
  const ieltsSetId = await upsertSet({
    userId: adminId,
    categoryId: ieltsId,
    title: "900 từ IELTS",
    description: "Từ vựng quan trọng cho bốn kỹ năng IELTS.",
    studyCount: 412,
    viewCount: 2240
  });

  const img = "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=800&q=80";
  const cards = [
    [officeId, "absent", "vắng mặt", "She was absent from the meeting yesterday.", "Cô ấy vắng mặt trong cuộc họp hôm qua.", "/ˈæbsənt/", "adjective"],
    [officeId, "contract", "hợp đồng", "Both parties signed the contract.", "Hai bên đã ký hợp đồng.", "/ˈkɒntrækt/", "noun"],
    [officeId, "deadline", "hạn chót", "The project deadline is next Friday.", "Hạn chót của dự án là thứ Sáu tới.", "/ˈdedlaɪn/", "noun"],
    [officeId, "customer", "khách hàng", "The customer asked for more information.", "Khách hàng đã hỏi thêm thông tin.", "/ˈkʌstəmər/", "noun"],
    [basicId, "hello", "xin chào", "Hello, it is nice to meet you.", "Xin chào, rất vui được gặp bạn.", "/həˈləʊ/", "interjection"],
    [basicId, "repeat", "lặp lại", "Could you repeat that, please?", "Bạn có thể lặp lại điều đó không?", "/rɪˈpiːt/", "verb"],
    [basicId, "understand", "hiểu", "I understand what you mean.", "Tôi hiểu ý bạn.", "/ˌʌndəˈstænd/", "verb"],
    [ieltsSetId, "improve", "cải thiện", "Regular practice will improve your fluency.", "Việc luyện tập thường xuyên sẽ cải thiện sự lưu loát của bạn.", "/ɪmˈpruːv/", "verb"],
    [ieltsSetId, "demonstrate", "chứng minh, thể hiện", "The results demonstrate clear progress.", "Kết quả thể hiện sự tiến bộ rõ ràng.", "/ˈdemənstreɪt/", "verb"],
    [ieltsSetId, "sustainable", "bền vững", "Cities need sustainable transport.", "Các thành phố cần giao thông bền vững.", "/səˈsteɪnəbəl/", "adjective"]
  ];
  for (const [setId, term, definition, example, exampleMeaning, pronunciation, partOfSpeech] of cards) {
    await insertCard({ setId, term, definition, example, exampleMeaning, pronunciation, partOfSpeech, imageUrl: img });
  }

  await seedBadgesAndMissions();
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Thiếu DATABASE_URL trong backend/.env");
  const schema = fs.readFileSync(path.join(__dirname, "postgres-schema.sql"), "utf8");
  await pool.query(schema);
  await seed();
  console.log("PostgreSQL schema and seed completed.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
