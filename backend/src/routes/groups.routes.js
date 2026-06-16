const express = require("express");
const { getPool, sql } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { createNotification } = require("../utils/notifications");

const router = express.Router();
router.use(auth);

function groupCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function memberRole(pool, groupId, userId) {
  const result = await pool.request().input("GroupId", sql.Int, groupId).input("UserId", sql.Int, userId)
    .query("SELECT Role FROM StudyGroupMembers WHERE GroupId=@GroupId AND UserId=@UserId AND Status=N'Active'");
  return result.recordset[0]?.Role || "";
}

async function requireMember(pool, groupId, userId) {
  const role = await memberRole(pool, groupId, userId);
  if (!role) {
    const pub = await pool.request().input("GroupId", sql.Int, groupId)
      .query("SELECT GroupId FROM StudyGroups WHERE GroupId=@GroupId AND IsPublic=1");
    if (!pub.recordset[0]) return null;
    return "Guest";
  }
  return role;
}

function canManage(role) {
  return role === "Owner" || role === "Moderator";
}

async function notifyMembers(pool, groupId, title, message, linkUrl) {
  const members = await pool.request().input("GroupId", sql.Int, groupId)
    .query("SELECT UserId FROM StudyGroupMembers WHERE GroupId=@GroupId AND Status=N'Active'");
  for (const member of members.recordset) await createNotification(pool, member.UserId, title, message, "info", linkUrl);
}

router.post("/", asyncHandler(async (req, res) => {
  if (!req.body.groupName?.trim()) return res.status(400).json({ message: "Tên nhóm là bắt buộc." });
  const pool = await getPool();
  let code = groupCode();
  for (let i = 0; i < 5; i += 1) {
    const exists = await pool.request().input("Code", sql.NVarChar(20), code).query("SELECT GroupId FROM StudyGroups WHERE GroupCode=@Code");
    if (!exists.recordset[0]) break;
    code = groupCode();
  }
  const result = await pool.request().input("OwnerUserId", sql.Int, req.user.id)
    .input("GroupName", sql.NVarChar(200), req.body.groupName.trim())
    .input("Description", sql.NVarChar(1000), req.body.description?.trim() || "")
    .input("GroupCode", sql.NVarChar(20), code)
    .input("IsPublic", sql.Bit, Boolean(req.body.isPublic))
    .query(`INSERT StudyGroups(OwnerUserId,GroupName,Description,GroupCode,IsPublic)
      OUTPUT INSERTED.* VALUES(@OwnerUserId,@GroupName,@Description,@GroupCode,@IsPublic)`);
  const group = result.recordset[0];
  await pool.request().input("GroupId", sql.Int, group.GroupId).input("UserId", sql.Int, req.user.id)
    .query("INSERT StudyGroupMembers(GroupId,UserId,Role) VALUES(@GroupId,@UserId,N'Owner')");
  res.status(201).json(group);
}));

router.get("/my", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().input("UserId", sql.Int, req.user.id).query(`
    SELECT g.*,m.Role,m.Status,
      (SELECT COUNT(*) FROM StudyGroupMembers sm WHERE sm.GroupId=g.GroupId AND sm.Status=N'Active') MemberCount
    FROM StudyGroups g JOIN StudyGroupMembers m ON m.GroupId=g.GroupId
    WHERE m.UserId=@UserId AND m.Status=N'Active' ORDER BY g.CreatedAt DESC`);
  res.json(result.recordset);
}));

router.post("/join", asyncHandler(async (req, res) => {
  const code = String(req.body.groupCode || "").trim().toUpperCase();
  const pool = await getPool();
  const group = await pool.request().input("Code", sql.NVarChar(20), code)
    .query("SELECT * FROM StudyGroups WHERE GroupCode=@Code");
  if (!group.recordset[0]) return res.status(404).json({ message: "Không tìm thấy nhóm với mã này." });
  const item = group.recordset[0];
  await pool.request().input("GroupId", sql.Int, item.GroupId).input("UserId", sql.Int, req.user.id).query(`
    MERGE StudyGroupMembers t USING(SELECT @GroupId GroupId,@UserId UserId)s ON t.GroupId=s.GroupId AND t.UserId=s.UserId
    WHEN MATCHED THEN UPDATE SET Status=N'Active',JoinedAt=GETDATE()
    WHEN NOT MATCHED THEN INSERT(GroupId,UserId,Role,Status) VALUES(@GroupId,@UserId,N'Member',N'Active');`);
  if (item.OwnerUserId !== req.user.id) {
    await createNotification(pool, item.OwnerUserId, "Thành viên mới", `Có thành viên mới tham gia nhóm ${item.GroupName}.`, "info", `group-detail.html?id=${item.GroupId}`);
  }
  res.json(item);
}));

router.get("/:groupId", asyncHandler(async (req, res) => {
  const groupId = Number(req.params.groupId);
  const pool = await getPool();
  const role = await requireMember(pool, groupId, req.user.id);
  if (!role) return res.status(403).json({ message: "Bạn không có quyền xem nhóm này." });
  const result = await pool.request().input("GroupId", sql.Int, groupId).query(`
    SELECT g.*,u.FullName OwnerName FROM StudyGroups g JOIN Users u ON u.UserId=g.OwnerUserId WHERE g.GroupId=@GroupId;
    SELECT COUNT(*) MemberCount FROM StudyGroupMembers WHERE GroupId=@GroupId AND Status=N'Active';
    SELECT gs.*,s.Title,s.Description,s.UserId SetOwnerId,(SELECT COUNT(*) FROM Flashcards f WHERE f.SetId=s.SetId) CardCount
    FROM StudyGroupSets gs JOIN FlashcardSets s ON s.SetId=gs.SetId WHERE gs.GroupId=@GroupId ORDER BY gs.CreatedAt DESC;
    SELECT a.*,s.Title SetTitle,p.Status MyStatus,p.BestQuizScore,p.CardsStudied
    FROM GroupAssignments a JOIN FlashcardSets s ON s.SetId=a.SetId
    LEFT JOIN GroupAssignmentProgress p ON p.AssignmentId=a.AssignmentId AND p.UserId=${Number(req.user.id)}
    WHERE a.GroupId=@GroupId ORDER BY a.CreatedAt DESC`);
  if (!result.recordsets[0][0]) return res.status(404).json({ message: "Không tìm thấy nhóm." });
  res.json({ ...result.recordsets[0][0], myRole: role, memberCount: result.recordsets[1][0].MemberCount, sets: result.recordsets[2], assignments: result.recordsets[3] });
}));

router.delete("/:groupId/leave", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (role === "Owner") return res.status(400).json({ message: "Owner không thể rời nhóm. Hãy xóa nhóm hoặc chuyển quyền trước." });
  await pool.request().input("GroupId", sql.Int, req.params.groupId).input("UserId", sql.Int, req.user.id)
    .query("UPDATE StudyGroupMembers SET Status=N'Removed' WHERE GroupId=@GroupId AND UserId=@UserId");
  res.json({ message: "Đã rời nhóm." });
}));

router.post("/:groupId/sets", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Chỉ owner/moderator được thêm list." });
  const result = await pool.request().input("GroupId", sql.Int, req.params.groupId).input("SetId", sql.Int, req.body.setId)
    .input("UserId", sql.Int, req.user.id)
    .query("INSERT StudyGroupSets(GroupId,SetId,AddedByUserId) OUTPUT INSERTED.* VALUES(@GroupId,@SetId,@UserId)");
  await notifyMembers(pool, req.params.groupId, "Nhóm có list mới", "Một list từ mới vừa được thêm vào nhóm.", `group-detail.html?id=${req.params.groupId}`);
  res.status(201).json(result.recordset[0]);
}));

router.delete("/:groupId/sets/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Bạn không có quyền xóa list khỏi nhóm." });
  await pool.request().input("GroupId", sql.Int, req.params.groupId).input("SetId", sql.Int, req.params.setId)
    .query("DELETE StudyGroupSets WHERE GroupId=@GroupId AND SetId=@SetId");
  res.json({ message: "Đã xóa list khỏi nhóm." });
}));

router.get("/:groupId/members", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await requireMember(pool, req.params.groupId, req.user.id);
  if (!role) return res.status(403).json({ message: "Bạn không có quyền xem thành viên." });
  const result = await pool.request().input("GroupId", sql.Int, req.params.groupId).query(`
    SELECT m.*,u.FullName,u.Email FROM StudyGroupMembers m JOIN Users u ON u.UserId=m.UserId
    WHERE m.GroupId=@GroupId AND m.Status=N'Active' ORDER BY m.Role DESC,m.JoinedAt`);
  res.json(result.recordset);
}));

router.delete("/:groupId/members/:userId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Bạn không có quyền xóa thành viên." });
  await pool.request().input("GroupId", sql.Int, req.params.groupId).input("UserId", sql.Int, req.params.userId)
    .query("UPDATE StudyGroupMembers SET Status=N'Removed' WHERE GroupId=@GroupId AND UserId=@UserId AND Role<>N'Owner'");
  res.json({ message: "Đã xóa thành viên." });
}));

router.post("/:groupId/assignments", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Bạn không có quyền giao bài." });
  const result = await pool.request().input("GroupId", sql.Int, req.params.groupId).input("SetId", sql.Int, req.body.setId)
    .input("UserId", sql.Int, req.user.id).input("Title", sql.NVarChar(200), req.body.title?.trim())
    .input("Description", sql.NVarChar(1000), req.body.description?.trim() || "")
    .input("DueDate", sql.DateTime, req.body.dueDate || null).input("Score", sql.Int, req.body.requiredQuizScore || 0)
    .query(`INSERT GroupAssignments(GroupId,SetId,CreatedByUserId,Title,Description,DueDate,RequiredQuizScore)
      OUTPUT INSERTED.* VALUES(@GroupId,@SetId,@UserId,@Title,@Description,@DueDate,@Score)`);
  const assignment = result.recordset[0];
  await pool.request().input("AssignmentId", sql.Int, assignment.AssignmentId).input("GroupId", sql.Int, req.params.groupId)
    .query(`INSERT GroupAssignmentProgress(AssignmentId,UserId)
      SELECT @AssignmentId,UserId FROM StudyGroupMembers WHERE GroupId=@GroupId AND Status=N'Active'`);
  await notifyMembers(pool, req.params.groupId, "Bài tập nhóm mới", `Bạn có bài tập mới: ${assignment.Title}.`, `group-detail.html?id=${req.params.groupId}`);
  res.status(201).json(assignment);
}));

router.get("/:groupId/assignments", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await requireMember(pool, req.params.groupId, req.user.id);
  if (!role) return res.status(403).json({ message: "Bạn không có quyền xem bài tập." });
  const result = await pool.request().input("GroupId", sql.Int, req.params.groupId).input("UserId", sql.Int, req.user.id).query(`
    SELECT a.*,s.Title SetTitle,p.Status,p.BestQuizScore,p.CardsStudied,p.CompletedAt
    FROM GroupAssignments a JOIN FlashcardSets s ON s.SetId=a.SetId
    LEFT JOIN GroupAssignmentProgress p ON p.AssignmentId=a.AssignmentId AND p.UserId=@UserId
    WHERE a.GroupId=@GroupId ORDER BY a.CreatedAt DESC`);
  res.json(result.recordset);
}));

router.get("/:groupId/assignments/:assignmentId/progress", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Bạn không có quyền xem tiến độ." });
  const result = await pool.request().input("AssignmentId", sql.Int, req.params.assignmentId).query(`
    SELECT u.FullName,u.Email,p.Status,p.BestQuizScore,p.CardsStudied,p.CompletedAt,p.UpdatedAt
    FROM GroupAssignmentProgress p JOIN Users u ON u.UserId=p.UserId
    WHERE p.AssignmentId=@AssignmentId ORDER BY p.Status DESC,u.FullName`);
  res.json(result.recordset);
}));

router.post("/assignments/:assignmentId/update-progress", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const assignment = await pool.request().input("AssignmentId", sql.Int, req.params.assignmentId)
    .query("SELECT * FROM GroupAssignments WHERE AssignmentId=@AssignmentId");
  if (!assignment.recordset[0]) return res.status(404).json({ message: "Không tìm thấy bài tập." });
  const a = assignment.recordset[0];
  const role = await memberRole(pool, a.GroupId, req.user.id);
  if (!role) return res.status(403).json({ message: "Bạn không thuộc nhóm này." });
  const bestScore = Math.max(Number(req.body.bestQuizScore) || 0, 0);
  const status = bestScore >= a.RequiredQuizScore || req.body.status === "Completed" ? "Completed" : (req.body.status || "InProgress");
  const result = await pool.request().input("AssignmentId", sql.Int, a.AssignmentId).input("UserId", sql.Int, req.user.id)
    .input("Status", sql.NVarChar(20), status).input("BestQuizScore", sql.Int, bestScore)
    .input("CardsStudied", sql.Int, req.body.cardsStudied || 0)
    .query(`UPDATE GroupAssignmentProgress SET Status=@Status,
      BestQuizScore=CASE WHEN @BestQuizScore>BestQuizScore THEN @BestQuizScore ELSE BestQuizScore END,
      CardsStudied=CASE WHEN @CardsStudied>CardsStudied THEN @CardsStudied ELSE CardsStudied END,
      CompletedAt=CASE WHEN @Status=N'Completed' AND CompletedAt IS NULL THEN GETDATE() ELSE CompletedAt END,
      UpdatedAt=GETDATE() OUTPUT INSERTED.* WHERE AssignmentId=@AssignmentId AND UserId=@UserId`);
  if (status === "Completed") {
    const managers = await pool.request().input("GroupId", sql.Int, a.GroupId)
      .query("SELECT UserId FROM StudyGroupMembers WHERE GroupId=@GroupId AND Status=N'Active' AND Role IN(N'Owner',N'Moderator')");
    for (const manager of managers.recordset) await createNotification(pool, manager.UserId, "Bài tập đã hoàn thành", "Một thành viên vừa hoàn thành bài tập nhóm.", "success", `group-detail.html?id=${a.GroupId}`);
  }
  res.json(result.recordset[0]);
}));

module.exports = router;
