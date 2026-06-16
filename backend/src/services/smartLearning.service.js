async function updateStreak(pool, userId) {
  await pool.query(`
    INSERT INTO studystreaks(userid,currentstreak,longeststreak,laststudydate,updatedat)
    VALUES($1,1,1,CURRENT_DATE,NOW())
    ON CONFLICT(userid) DO UPDATE SET
      currentstreak=CASE
        WHEN studystreaks.laststudydate=CURRENT_DATE THEN studystreaks.currentstreak
        WHEN studystreaks.laststudydate=CURRENT_DATE-INTERVAL '1 day' THEN studystreaks.currentstreak+1
        ELSE 1 END,
      laststudydate=CURRENT_DATE,
      updatedat=NOW()`, [userId]);
  await pool.query(
    "UPDATE studystreaks SET longeststreak=GREATEST(longeststreak,currentstreak) WHERE userid=$1",
    [userId]
  );
}

async function incrementDailyStats(pool, userId, changes = {}) {
  const values = {
    newCardsStudied: changes.newCardsStudied || 0,
    reviewCardsStudied: changes.reviewCardsStudied || 0,
    quizCompleted: changes.quizCompleted || 0,
    rememberedCards: changes.rememberedCards || 0,
    difficultCards: changes.difficultCards || 0
  };
  await pool.query(`
    INSERT INTO dailylearningstats(
      userid,studydate,newcardsstudied,reviewcardsstudied,quizcompleted,rememberedcards,difficultcards
    ) VALUES($1,CURRENT_DATE,$2,$3,$4,$5,$6)
    ON CONFLICT(userid,studydate) DO UPDATE SET
      newcardsstudied=dailylearningstats.newcardsstudied+EXCLUDED.newcardsstudied,
      reviewcardsstudied=dailylearningstats.reviewcardsstudied+EXCLUDED.reviewcardsstudied,
      quizcompleted=dailylearningstats.quizcompleted+EXCLUDED.quizcompleted,
      rememberedcards=dailylearningstats.rememberedcards+EXCLUDED.rememberedcards,
      difficultcards=dailylearningstats.difficultcards+EXCLUDED.difficultcards,
      updatedat=NOW()`,
    [userId, values.newCardsStudied, values.reviewCardsStudied, values.quizCompleted, values.rememberedCards, values.difficultCards]
  );
}

async function updateCardMemory(pool, userId, cardId, remembered, rememberLevel = 0) {
  const correct = remembered ? 1 : 0;
  const wrong = remembered ? 0 : 1;
  const isDifficult = !remembered || rememberLevel <= 2;
  const nextDays = remembered ? Math.max(1, rememberLevel) * 2 : 1;
  await pool.query(`
    INSERT INTO usercardmemory(
      userid,cardid,rememberlevel,correctcount,wrongcount,lastreviewedat,nextreviewat,isdifficult
    ) VALUES($1,$2,$3,$4,$5,NOW(),NOW()+($6 || ' days')::interval,$7)
    ON CONFLICT(userid,cardid) DO UPDATE SET
      rememberlevel=$3,
      correctcount=usercardmemory.correctcount+$4,
      wrongcount=usercardmemory.wrongcount+$5,
      lastreviewedat=NOW(),
      nextreviewat=NOW()+($6 || ' days')::interval,
      isdifficult=$7,
      updatedat=NOW()`,
    [userId, cardId, rememberLevel, correct, wrong, nextDays, isDifficult]
  );
  await incrementDailyStats(pool, userId, {
    reviewCardsStudied: 1,
    rememberedCards: remembered ? 1 : 0,
    difficultCards: isDifficult ? 1 : 0
  });
  await updateStreak(pool, userId);
}

module.exports = { updateStreak, incrementDailyStats, updateCardMemory };
