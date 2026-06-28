const reasonLabels={wrong_definition:"Sai nghia",wrong_pronunciation:"Sai phat am",wrong_example:"Sai vi du",wrong_example_meaning:"Sai nghia vi du",inappropriate_image:"Anh khong phu hop",spam:"Spam",other:"Khac"};
async function loadCardReports(){
  if(!requireAdmin())return;
  const host=document.getElementById("card-report-list");setLoading(host,"Dang tai bao loi...");
  try{
    const items=await apiGet("/admin/card-reports");
    if(!items.length)return showEmpty(host,"Chua co bao loi flashcard.");
    host.innerHTML=items.map(item=>`<article class="approval-card"><span class="status ${(item.Status||"").toLowerCase()}">${escapeHtml(item.Status||"Unknown")}</span><h3>${escapeHtml(item.Term||"Card da xoa")} - ${escapeHtml(item.Definition||"")}</h3><p><strong>${reasonLabels[item.ReasonType]||item.ReasonType||"other"}:</strong> ${escapeHtml(item.Description||"Khong co mo ta.")}</p><small>${escapeHtml(item.ReporterName||"Unknown")} · ${escapeHtml(item.SetTitle||"Bo tu da xoa")} · ${formatDate(item.CreatedAt)}</small>${item.Status==="Pending"?`<div class="approval-actions"><button class="button button-success small" onclick="processReport(${item.CardReportId},'Resolved')">Da xu ly</button><button class="button button-danger small" onclick="processReport(${item.CardReportId},'Rejected')">Bo qua</button></div>`:""}</article>`).join("");
  }catch(error){
    showEmpty(host,error.message||"Chuc nang chua duoc trien khai.");
  }
}
async function processReport(id,status){const adminNote=prompt("Ghi chu xu ly (co the de trong):")||"";await apiPut(`/admin/card-reports/${id}/status`,{status,adminNote});loadCardReports()}
document.addEventListener("DOMContentLoaded",loadCardReports);