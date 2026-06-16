const express=require("express");
const {getPool,sql}=require("../config/db");
const auth=require("../middleware/authMiddleware");
const asyncHandler=require("../utils/asyncHandler");
const {createNotification}=require("../utils/notifications");
const router=express.Router();

router.get("/set/:setId",asyncHandler(async(req,res)=>{
 const pool=await getPool(),setId=Number(req.params.setId);
 const result=await pool.request().input("SetId",sql.Int,setId).query(`
  SELECT CAST(ISNULL(AVG(CAST(Rating AS DECIMAL(10,2))),0) AS DECIMAL(10,2)) averageRating,COUNT(*) totalRatings FROM SetRatings WHERE SetId=@SetId;
  SELECT r.RatingId,r.UserId,u.FullName,u.AvatarUrl,r.Rating,r.Comment,r.CreatedAt
  FROM SetRatings r JOIN Users u ON u.UserId=r.UserId WHERE r.SetId=@SetId ORDER BY r.UpdatedAt DESC`);
 res.json({averageRating:result.recordsets[0][0].averageRating,totalRatings:result.recordsets[0][0].totalRatings,ratings:result.recordsets[1]});
}));
router.post("/set/:setId",auth,asyncHandler(async(req,res)=>{
 const rating=Number(req.body.rating),comment=req.body.comment?.trim()||"";
 if(!Number.isInteger(rating)||rating<1||rating>5)return res.status(400).json({message:"Đánh giá phải từ 1 đến 5 sao."});
 const pool=await getPool(),setId=Number(req.params.setId);
 const owner=await pool.request().input("SetId",sql.Int,setId).query("SELECT UserId,Title FROM FlashcardSets WHERE SetId=@SetId");
 if(!owner.recordset[0])return res.status(404).json({message:"Không tìm thấy list."});
 const result=await pool.request().input("UserId",sql.Int,req.user.id).input("SetId",sql.Int,setId)
  .input("Rating",sql.Int,rating).input("Comment",sql.NVarChar(1000),comment).query(`
   MERGE SetRatings t USING(SELECT @UserId UserId,@SetId SetId)s ON t.UserId=s.UserId AND t.SetId=s.SetId
   WHEN MATCHED THEN UPDATE SET Rating=@Rating,Comment=@Comment,UpdatedAt=GETDATE()
   WHEN NOT MATCHED THEN INSERT(UserId,SetId,Rating,Comment) VALUES(@UserId,@SetId,@Rating,@Comment)
   OUTPUT INSERTED.*;`);
 if(owner.recordset[0].UserId!==req.user.id)await createNotification(pool,owner.recordset[0].UserId,"Đánh giá mới",`List "${owner.recordset[0].Title}" vừa có đánh giá mới.`,"success",`set-detail.html?id=${setId}`);
 res.json(result.recordset[0]);
}));
router.delete("/:ratingId",auth,asyncHandler(async(req,res)=>{
 const pool=await getPool(),result=await pool.request().input("Id",sql.Int,req.params.ratingId).input("UserId",sql.Int,req.user.id).input("IsAdmin",sql.Bit,req.user.role==="Admin")
  .query("DELETE FROM SetRatings WHERE RatingId=@Id AND (UserId=@UserId OR @IsAdmin=1)");
 if(!result.rowsAffected[0])return res.status(404).json({message:"Không tìm thấy đánh giá hoặc bạn không có quyền xóa."});
 res.json({message:"Đã xóa đánh giá."});
}));
module.exports=router;
