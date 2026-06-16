const { sql } = require("../config/db");

const zeroStats = {
  newCardsStudied: 0,
  reviewCardsStudied: 0,
  quizCompleted: 0,
  rememberedCards: 0,
  difficultCards: 0
};

async function updateStreak(executor, userId) {
  const result = await executor.request()
    .input("UserId", sql.Int, userId)
    .query(`
      DECLARE @Today DATE = CAST(GETDATE() AS DATE);

      IF NOT EXISTS (SELECT 1 FROM StudyStreaks WHERE UserId=@UserId)
      BEGIN
        INSERT INTO StudyStreaks(UserId,CurrentStreak,LongestStreak,LastStudyDate)
        VALUES(@UserId,1,1,@Today);
      END
      ELSE
      BEGIN
        UPDATE StudyStreaks
        SET CurrentStreak = CASE
              WHEN LastStudyDate=@Today THEN CurrentStreak
              WHEN LastStudyDate=DATEADD(DAY,-1,@Today) THEN CurrentStreak+1
              ELSE 1
            END,
            LastStudyDate=@Today,
            UpdatedAt=GETDATE()
        WHERE UserId=@UserId AND (LastStudyDate IS NULL OR LastStudyDate<>@Today);

        UPDATE StudyStreaks
        SET LongestStreak=CASE WHEN CurrentStreak>LongestStreak THEN CurrentStreak ELSE LongestStreak END,
            UpdatedAt=GETDATE()
        WHERE UserId=@UserId;
      END

      SELECT CurrentStreak currentStreak,LongestStreak longestStreak,LastStudyDate lastStudyDate
      FROM StudyStreaks WHERE UserId=@UserId;
    `);
  return result.recordset[0];
}

async function incrementDailyStats(executor, userId, changes = {}) {
  const values = { ...zeroStats, ...changes };
  const result = await executor.request()
    .input("UserId", sql.Int, userId)
    .input("NewCardsStudied", sql.Int, values.newCardsStudied)
    .input("ReviewCardsStudied", sql.Int, values.reviewCardsStudied)
    .input("QuizCompleted", sql.Int, values.quizCompleted)
    .input("RememberedCards", sql.Int, values.rememberedCards)
    .input("DifficultCards", sql.Int, values.difficultCards)
    .query(`
      MERGE DailyLearningStats AS target
      USING (SELECT @UserId UserId,CAST(GETDATE() AS DATE) StudyDate) AS source
      ON target.UserId=source.UserId AND target.StudyDate=source.StudyDate
      WHEN MATCHED THEN UPDATE SET
        NewCardsStudied=target.NewCardsStudied+@NewCardsStudied,
        ReviewCardsStudied=target.ReviewCardsStudied+@ReviewCardsStudied,
        QuizCompleted=target.QuizCompleted+@QuizCompleted,
        RememberedCards=target.RememberedCards+@RememberedCards,
        DifficultCards=target.DifficultCards+@DifficultCards,
        UpdatedAt=GETDATE()
      WHEN NOT MATCHED THEN
        INSERT(UserId,StudyDate,NewCardsStudied,ReviewCardsStudied,QuizCompleted,RememberedCards,DifficultCards)
        VALUES(@UserId,CAST(GETDATE() AS DATE),@NewCardsStudied,@ReviewCardsStudied,@QuizCompleted,@RememberedCards,@DifficultCards)
      OUTPUT INSERTED.*;
    `);
  return result.recordset[0];
}

async function recordReviewResult(pool, userId, { cardId, result, rememberLevel }) {
  const level = Number(rememberLevel);
  if (!Number.isInteger(Number(cardId)) || !["remembered", "forgot"].includes(result) || ![1, 2, 3, 4].includes(level)) {
    const error = new Error("Kết quả ôn tập không hợp lệ.");
    error.status = 400;
    throw error;
  }

  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const cardCheck = await transaction.request().input("CardId", sql.Int, cardId)
      .query("SELECT CardId FROM Flashcards WHERE CardId=@CardId");
    if (!cardCheck.recordset[0]) {
      const error = new Error("Không tìm thấy flashcard.");
      error.status = 404;
      throw error;
    }

    const previous = await transaction.request()
      .input("UserId", sql.Int, userId).input("CardId", sql.Int, cardId)
      .query("SELECT * FROM UserCardMemory WHERE UserId=@UserId AND CardId=@CardId");
    const old = previous.recordset[0];
    const correctCount = Number(old?.CorrectCount || 0) + (result === "remembered" ? 1 : 0);
    const wrongCount = Number(old?.WrongCount || 0) + (result === "forgot" ? 1 : 0);
    const finalLevel = result === "remembered" ? Math.max(level, 3) : Math.min(level, 2);
    const isDifficult = result === "forgot" || !(correctCount >= 2 && wrongCount < 2) && Boolean(old?.IsDifficult);

    const memory = await transaction.request()
      .input("UserId", sql.Int, userId).input("CardId", sql.Int, cardId)
      .input("RememberLevel", sql.Int, finalLevel)
      .input("CorrectCount", sql.Int, correctCount).input("WrongCount", sql.Int, wrongCount)
      .input("IsDifficult", sql.Bit, isDifficult)
      .query(`
        MERGE UserCardMemory AS target
        USING (SELECT @UserId UserId,@CardId CardId) AS source
        ON target.UserId=source.UserId AND target.CardId=source.CardId
        WHEN MATCHED THEN UPDATE SET RememberLevel=@RememberLevel,CorrectCount=@CorrectCount,
          WrongCount=@WrongCount,IsDifficult=@IsDifficult,LastReviewedAt=GETDATE(),
          NextReviewAt=CASE @RememberLevel
            WHEN 1 THEN DATEADD(MINUTE,10,GETDATE())
            WHEN 2 THEN DATEADD(DAY,1,GETDATE())
            WHEN 3 THEN DATEADD(DAY,3,GETDATE())
            ELSE DATEADD(DAY,7,GETDATE()) END,
          UpdatedAt=GETDATE()
        WHEN NOT MATCHED THEN
          INSERT(UserId,CardId,RememberLevel,CorrectCount,WrongCount,LastReviewedAt,NextReviewAt,IsDifficult)
          VALUES(@UserId,@CardId,@RememberLevel,@CorrectCount,@WrongCount,GETDATE(),
            CASE @RememberLevel WHEN 1 THEN DATEADD(MINUTE,10,GETDATE()) WHEN 2 THEN DATEADD(DAY,1,GETDATE())
              WHEN 3 THEN DATEADD(DAY,3,GETDATE()) ELSE DATEADD(DAY,7,GETDATE()) END,@IsDifficult)
        OUTPUT INSERTED.*;
      `);

    await incrementDailyStats(transaction, userId, {
      newCardsStudied: old ? 0 : 1,
      reviewCardsStudied: 1,
      rememberedCards: result === "remembered" ? 1 : 0,
      difficultCards: result === "forgot" ? 1 : 0
    });
    const streak = await updateStreak(transaction, userId);
    await transaction.commit();
    return { memory: memory.recordset[0], streak };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

module.exports = { updateStreak, incrementDailyStats, recordReviewResult };
