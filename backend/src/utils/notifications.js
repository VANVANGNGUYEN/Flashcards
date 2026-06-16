async function createNotification(pool, userId, title, message, type = "info", linkUrl = null) {
  if (userId === null || userId === undefined) return;
  await pool.query(
    `INSERT INTO notifications(userid,title,message,type,linkurl)
     VALUES($1,$2,$3,$4,$5)`,
    [userId, title, message, type, linkUrl]
  );
}

module.exports = { createNotification };
