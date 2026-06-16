const express=require("express"),{getPool,sql}=require("../config/db");
const auth=require("../middleware/authMiddleware"),asyncHandler=require("../utils/asyncHandler");
const router=express.Router();router.use(auth);
router.get("/",asyncHandler(async(req,res)=>{const p=await getPool(),r=await p.request().input("UserId",sql.Int,req.user.id).query("SELECT * FROM Notifications WHERE UserId=@UserId ORDER BY CreatedAt DESC");res.json(r.recordset)}));
router.get("/unread-count",asyncHandler(async(req,res)=>{const p=await getPool(),r=await p.request().input("UserId",sql.Int,req.user.id).query("SELECT COUNT(*) unreadCount FROM Notifications WHERE UserId=@UserId AND IsRead=0");res.json(r.recordset[0])}));
router.put("/read-all",asyncHandler(async(req,res)=>{const p=await getPool();await p.request().input("UserId",sql.Int,req.user.id).query("UPDATE Notifications SET IsRead=1 WHERE UserId=@UserId");res.json({message:"Đã đọc tất cả."})}));
router.put("/:id/read",asyncHandler(async(req,res)=>{const p=await getPool();await p.request().input("Id",sql.Int,req.params.id).input("UserId",sql.Int,req.user.id).query("UPDATE Notifications SET IsRead=1 WHERE NotificationId=@Id AND UserId=@UserId");res.json({message:"Đã đọc."})}));
router.delete("/:id",asyncHandler(async(req,res)=>{const p=await getPool();await p.request().input("Id",sql.Int,req.params.id).input("UserId",sql.Int,req.user.id).query("DELETE Notifications WHERE NotificationId=@Id AND UserId=@UserId");res.json({message:"Đã xóa."})}));
module.exports=router;
