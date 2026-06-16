const { sql } = require("../config/db");

async function createNotification(executor, userId, title, message, type = "info", linkUrl = null) {
  if (userId === null || userId === undefined) return;
  await executor.request().input("UserId",sql.Int,userId)
    .input("Title",sql.NVarChar(200),title).input("Message",sql.NVarChar(1000),message)
    .input("Type",sql.NVarChar(50),type).input("LinkUrl",sql.NVarChar(500),linkUrl)
    .query("INSERT INTO Notifications(UserId,Title,Message,Type,LinkUrl) VALUES(@UserId,@Title,@Message,@Type,@LinkUrl)");
}
module.exports={createNotification};
