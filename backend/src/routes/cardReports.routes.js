const express=require("express"),{getPool,sql}=require("../config/db");
const auth=require("../middleware/authMiddleware"),admin=require("../middleware/adminMiddleware"),asyncHandler=require("../utils/asyncHandler");
const {createNotification}=require("../utils/notifications"),router=express.Router();
const reasons=["wrong_definition","wrong_pronunciation","wrong_example","wrong_example_meaning","inappropriate_image","spam","other"];
router.post("/",auth,asyncHandler(async(req,res)=>{
 if(!reasons.includes(req.body.reasonType))return res.status(400).json({message:"Loại báo lỗi không hợp lệ."});
 const p=await getPool(),card=await p.request().input("CardId",sql.Int,req.body.cardId).query("SELECT CardId,SetId,Term FROM Flashcards WHERE CardId=@CardId");
 if(!card.recordset[0])return res.status(404).json({message:"Không tìm thấy flashcard."});
 const r=await p.request().input("UserId",sql.Int,req.user.id).input("CardId",sql.Int,req.body.cardId).input("SetId",sql.Int,card.recordset[0].SetId)
  .input("Reason",sql.NVarChar(50),req.body.reasonType).input("Description",sql.NVarChar(1000),req.body.description?.trim()||"")
  .query("INSERT CardReports(UserId,CardId,SetId,ReasonType,Description) OUTPUT INSERTED.* VALUES(@UserId,@CardId,@SetId,@Reason,@Description)");
 const admins=await p.request().query("SELECT UserId FROM Users WHERE Role=N'Admin' AND Status=N'Active'");
 for(const a of admins.recordset)await createNotification(p,a.UserId,"Báo lỗi flashcard mới",`Từ "${card.recordset[0].Term}" vừa được báo lỗi.`,"warning","admin-card-reports.html");
 res.status(201).json(r.recordset[0]);
}));
router.get("/admin",auth,admin,asyncHandler(async(req,res)=>{const p=await getPool(),r=await p.request().query(`SELECT cr.*,f.Term,f.Definition,f.Example,f.ExampleMeaning,s.Title SetTitle,u.FullName ReporterName FROM CardReports cr JOIN Flashcards f ON f.CardId=cr.CardId LEFT JOIN FlashcardSets s ON s.SetId=cr.SetId JOIN Users u ON u.UserId=cr.UserId ORDER BY CASE cr.Status WHEN N'Pending' THEN 0 ELSE 1 END,cr.CreatedAt DESC`);res.json(r.recordset)}));
router.put("/admin/:id/status",auth,admin,asyncHandler(async(req,res)=>{
 const status=["Resolved","Rejected"].includes(req.body.status)?req.body.status:"Pending",p=await getPool();
 const r=await p.request().input("Id",sql.Int,req.params.id).input("Status",sql.NVarChar(20),status).input("Note",sql.NVarChar(1000),req.body.adminNote?.trim()||"")
  .query("UPDATE CardReports SET Status=@Status,AdminNote=@Note,UpdatedAt=GETDATE() OUTPUT INSERTED.* WHERE CardReportId=@Id");
 if(!r.recordset[0])return res.status(404).json({message:"Không tìm thấy báo lỗi."});
 await createNotification(p,r.recordset[0].UserId,"Báo lỗi đã được xử lý",`Báo lỗi flashcard của bạn có trạng thái: ${status}.`,"info","notifications.html");
 res.json(r.recordset[0]);
}));
module.exports=router;
