const express = require("express");
const { getPool } = require("../config/db");
const auth = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");
const { createNotification } = require("../utils/notifications");

const router = express.Router();
router.use(auth);

function groupCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function memberRole(pool, groupId, userId) {
  const result = await pool.query("SELECT role FROM studygroupmembers WHERE groupid=$1 AND userid=$2 AND status='Active'", [groupId, userId]);
  return result.rows[0]?.role || "";
}

async function requireMember(pool, groupId, userId) {
  const role = await memberRole(pool, groupId, userId);
  if (role) return role;
  const pub = await pool.query("SELECT groupid FROM studygroups WHERE groupid=$1 AND ispublic=true", [groupId]);
  return pub.rows[0] ? "Guest" : "";
}

const canManage = (role) => role === "Owner" || role === "Moderator";

async function notifyMembers(pool, groupId, title, message, linkUrl) {
  const members = await pool.query("SELECT userid FROM studygroupmembers WHERE groupid=$1 AND status='Active'", [groupId]);
  for (const member of members.rows) await createNotification(pool, member.userid, title, message, "info", linkUrl);
}

router.post("/", asyncHandler(async (req, res) => {
  if (!req.body.groupName?.trim()) return res.status(400).json({ message: "Tên nhóm là bắt buộc." });
  const pool = await getPool();
  let code = groupCode();
  for (let i = 0; i < 5; i += 1) {
    const exists = await pool.query("SELECT groupid FROM studygroups WHERE groupcode=$1", [code]);
    if (!exists.rows[0]) break;
    code = groupCode();
  }
  const result = await pool.query(`
    INSERT INTO studygroups(owneruserid,groupname,description,groupcode,ispublic)
    VALUES($1,$2,$3,$4,$5)
    RETURNING groupid AS "GroupId",owneruserid AS "OwnerUserId",groupname AS "GroupName",
      description AS "Description",groupcode AS "GroupCode",ispublic AS "IsPublic",createdat AS "CreatedAt"`,
    [req.user.id, req.body.groupName.trim(), req.body.description?.trim() || "", code, Boolean(req.body.isPublic)]);
  const group = result.rows[0];
  await pool.query("INSERT INTO studygroupmembers(groupid,userid,role) VALUES($1,$2,'Owner')", [group.GroupId, req.user.id]);
  res.status(201).json(group);
}));

router.get("/my", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.query(`
    SELECT g.groupid AS "GroupId",g.owneruserid AS "OwnerUserId",g.groupname AS "GroupName",
      g.description AS "Description",g.groupcode AS "GroupCode",g.ispublic AS "IsPublic",
      g.createdat AS "CreatedAt",m.role AS "Role",m.status AS "Status",
      (SELECT COUNT(*)::int FROM studygroupmembers sm WHERE sm.groupid=g.groupid AND sm.status='Active') AS "MemberCount"
    FROM studygroups g JOIN studygroupmembers m ON m.groupid=g.groupid
    WHERE m.userid=$1 AND m.status='Active' ORDER BY g.createdat DESC`, [req.user.id]);
  res.json(result.rows);
}));

router.post("/join", asyncHandler(async (req, res) => {
  const code = String(req.body.groupCode || "").trim().toUpperCase();
  const pool = await getPool();
  const group = await pool.query("SELECT * FROM studygroups WHERE groupcode=$1", [code]);
  if (!group.rows[0]) return res.status(404).json({ message: "Không tìm thấy nhóm với mã này." });
  const item = group.rows[0];
  await pool.query(`
    INSERT INTO studygroupmembers(groupid,userid,role,status)
    VALUES($1,$2,'Member','Active')
    ON CONFLICT(groupid,userid) DO UPDATE SET status='Active',joinedat=NOW()`,
    [item.groupid, req.user.id]);
  if (item.owneruserid !== req.user.id) {
    await createNotification(pool, item.owneruserid, "Thành viên mới", `Có thành viên mới tham gia nhóm ${item.groupname}.`, "info", `group-detail.html?id=${item.groupid}`);
  }
  res.json({ GroupId: item.groupid, GroupName: item.groupname, GroupCode: item.groupcode });
}));

router.get("/:groupId", asyncHandler(async (req, res) => {
  const groupId = Number(req.params.groupId);
  const pool = await getPool();
  const role = await requireMember(pool, groupId, req.user.id);
  if (!role) return res.status(403).json({ message: "Bạn không có quyền xem nhóm này." });
  const group = await pool.query(`SELECT g.groupid AS "GroupId",g.owneruserid AS "OwnerUserId",g.groupname AS "GroupName",
    g.description AS "Description",g.groupcode AS "GroupCode",g.ispublic AS "IsPublic",g.createdat AS "CreatedAt",
    u.fullname AS "OwnerName" FROM studygroups g JOIN users u ON u.userid=g.owneruserid WHERE g.groupid=$1`, [groupId]);
  if (!group.rows[0]) return res.status(404).json({ message: "Không tìm thấy nhóm." });
  const count = await pool.query("SELECT COUNT(*)::int AS count FROM studygroupmembers WHERE groupid=$1 AND status='Active'", [groupId]);
  const sets = await pool.query(`SELECT gs.groupsetid AS "GroupSetId",gs.groupid AS "GroupId",gs.setid AS "SetId",
    s.title AS "Title",s.description AS "Description",s.userid AS "SetOwnerId",
    (SELECT COUNT(*)::int FROM flashcards f WHERE f.setid=s.setid) AS "CardCount"
    FROM studygroupsets gs JOIN flashcardsets s ON s.setid=gs.setid WHERE gs.groupid=$1 ORDER BY gs.createdat DESC`, [groupId]);
  const assignments = await pool.query(`SELECT a.assignmentid AS "AssignmentId",a.groupid AS "GroupId",a.setid AS "SetId",
    a.title AS "Title",a.description AS "Description",a.duedate AS "DueDate",a.requiredquizscore AS "RequiredQuizScore",
    s.title AS "SetTitle",p.status AS "MyStatus",p.bestquizscore AS "BestQuizScore",p.cardsstudied AS "CardsStudied"
    FROM groupassignments a JOIN flashcardsets s ON s.setid=a.setid
    LEFT JOIN groupassignmentprogress p ON p.assignmentid=a.assignmentid AND p.userid=$2
    WHERE a.groupid=$1 ORDER BY a.createdat DESC`, [groupId, req.user.id]);
  res.json({ ...group.rows[0], myRole: role, memberCount: count.rows[0].count, sets: sets.rows, assignments: assignments.rows });
}));

router.delete("/:groupId/leave", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (role === "Owner") return res.status(400).json({ message: "Owner không thể rời nhóm." });
  await pool.query("UPDATE studygroupmembers SET status='Removed' WHERE groupid=$1 AND userid=$2", [req.params.groupId, req.user.id]);
  res.json({ message: "Đã rời nhóm." });
}));

router.post("/:groupId/sets", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Chỉ owner/moderator được thêm list." });
  const result = await pool.query(`INSERT INTO studygroupsets(groupid,setid,addedbyuserid)
    VALUES($1,$2,$3) ON CONFLICT(groupid,setid) DO NOTHING
    RETURNING groupsetid AS "GroupSetId",groupid AS "GroupId",setid AS "SetId"`,
    [req.params.groupId, req.body.setId, req.user.id]);
  await notifyMembers(pool, req.params.groupId, "Nhóm có list mới", "Một list từ mới vừa được thêm vào nhóm.", `group-detail.html?id=${req.params.groupId}`);
  res.status(201).json(result.rows[0] || { message: "List đã có trong nhóm." });
}));

router.delete("/:groupId/sets/:setId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Bạn không có quyền xóa list khỏi nhóm." });
  await pool.query("DELETE FROM studygroupsets WHERE groupid=$1 AND setid=$2", [req.params.groupId, req.params.setId]);
  res.json({ message: "Đã xóa list khỏi nhóm." });
}));

router.get("/:groupId/members", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await requireMember(pool, req.params.groupId, req.user.id);
  if (!role) return res.status(403).json({ message: "Bạn không có quyền xem thành viên." });
  const result = await pool.query(`SELECT m.memberid AS "MemberId",m.groupid AS "GroupId",m.userid AS "UserId",
    m.role AS "Role",m.status AS "Status",m.joinedat AS "JoinedAt",u.fullname AS "FullName",u.email AS "Email"
    FROM studygroupmembers m JOIN users u ON u.userid=m.userid
    WHERE m.groupid=$1 AND m.status='Active' ORDER BY m.role DESC,m.joinedat`, [req.params.groupId]);
  res.json(result.rows);
}));

router.delete("/:groupId/members/:userId", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Bạn không có quyền xóa thành viên." });
  await pool.query("UPDATE studygroupmembers SET status='Removed' WHERE groupid=$1 AND userid=$2 AND role<>'Owner'", [req.params.groupId, req.params.userId]);
  res.json({ message: "Đã xóa thành viên." });
}));

router.post("/:groupId/assignments", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Bạn không có quyền giao bài." });
  const assignment = await pool.query(`INSERT INTO groupassignments(groupid,setid,createdbyuserid,title,description,duedate,requiredquizscore)
    VALUES($1,$2,$3,$4,$5,$6,$7)
    RETURNING assignmentid AS "AssignmentId",groupid AS "GroupId",setid AS "SetId",title AS "Title"`,
    [req.params.groupId, req.body.setId, req.user.id, req.body.title?.trim(), req.body.description?.trim() || "", req.body.dueDate || null, req.body.requiredQuizScore || 0]);
  await pool.query(`INSERT INTO groupassignmentprogress(assignmentid,userid)
    SELECT $1,userid FROM studygroupmembers WHERE groupid=$2 AND status='Active'
    ON CONFLICT(assignmentid,userid) DO NOTHING`, [assignment.rows[0].AssignmentId, req.params.groupId]);
  await notifyMembers(pool, req.params.groupId, "Bài tập nhóm mới", `Bạn có bài tập mới: ${assignment.rows[0].Title}.`, `group-detail.html?id=${req.params.groupId}`);
  res.status(201).json(assignment.rows[0]);
}));

router.get("/:groupId/assignments", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await requireMember(pool, req.params.groupId, req.user.id);
  if (!role) return res.status(403).json({ message: "Bạn không có quyền xem bài tập." });
  const result = await pool.query(`SELECT a.assignmentid AS "AssignmentId",a.setid AS "SetId",a.title AS "Title",
    a.description AS "Description",a.duedate AS "DueDate",a.requiredquizscore AS "RequiredQuizScore",
    s.title AS "SetTitle",p.status AS "Status",p.bestquizscore AS "BestQuizScore",p.cardsstudied AS "CardsStudied",p.completedat AS "CompletedAt"
    FROM groupassignments a JOIN flashcardsets s ON s.setid=a.setid
    LEFT JOIN groupassignmentprogress p ON p.assignmentid=a.assignmentid AND p.userid=$2
    WHERE a.groupid=$1 ORDER BY a.createdat DESC`, [req.params.groupId, req.user.id]);
  res.json(result.rows);
}));

router.get("/:groupId/assignments/:assignmentId/progress", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const role = await memberRole(pool, req.params.groupId, req.user.id);
  if (!canManage(role)) return res.status(403).json({ message: "Bạn không có quyền xem tiến độ." });
  const result = await pool.query(`SELECT u.fullname AS "FullName",u.email AS "Email",p.status AS "Status",
    p.bestquizscore AS "BestQuizScore",p.cardsstudied AS "CardsStudied",p.completedat AS "CompletedAt",p.updatedat AS "UpdatedAt"
    FROM groupassignmentprogress p JOIN users u ON u.userid=p.userid
    WHERE p.assignmentid=$1 ORDER BY p.status DESC,u.fullname`, [req.params.assignmentId]);
  res.json(result.rows);
}));

router.post("/assignments/:assignmentId/update-progress", asyncHandler(async (req, res) => {
  const pool = await getPool();
  const assignment = await pool.query("SELECT * FROM groupassignments WHERE assignmentid=$1", [req.params.assignmentId]);
  if (!assignment.rows[0]) return res.status(404).json({ message: "Không tìm thấy bài tập." });
  const a = assignment.rows[0];
  const role = await memberRole(pool, a.groupid, req.user.id);
  if (!role) return res.status(403).json({ message: "Bạn không thuộc nhóm này." });
  const bestScore = Math.max(Number(req.body.bestQuizScore) || 0, 0);
  const status = bestScore >= a.requiredquizscore || req.body.status === "Completed" ? "Completed" : (req.body.status || "InProgress");
  const result = await pool.query(`UPDATE groupassignmentprogress SET status=$1,
    bestquizscore=GREATEST(bestquizscore,$2),cardsstudied=GREATEST(cardsstudied,$3),
    completedat=CASE WHEN $1='Completed' AND completedat IS NULL THEN NOW() ELSE completedat END,updatedat=NOW()
    WHERE assignmentid=$4 AND userid=$5 RETURNING assignmentprogressid AS "AssignmentProgressId",status AS "Status"`,
    [status, bestScore, req.body.cardsStudied || 0, a.assignmentid, req.user.id]);
  res.json(result.rows[0]);
}));

module.exports = router;
