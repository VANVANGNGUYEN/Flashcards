const reasonLabels={wrong_definition:"Sai nghĩa",wrong_pronunciation:"Sai phát âm",wrong_example:"Sai ví dụ",wrong_example_meaning:"Sai nghĩa ví dụ",inappropriate_image:"Ảnh không phù hợp",spam:"Spam",other:"Khác"};
async function loadCardReports(){
  if(!requireAdmin())return;
  const host=document.getElementById("card-report-list");setLoading(host,"Đang tải báo lỗi...");
  try{const items=await apiGet("/card-reports/admin");if(!items.length)return showEmpty(host,"Chưa có báo lỗi flashcard.");
  host.innerHTML=items.map(item=>`<article class="approval-card"><span class="status ${item.Status.toLowerCase()}">${escapeHtml(item.Status)}</span><h3>${escapeHtml(item.Term)} - ${escapeHtml(item.Definition)}</h3><p><strong>${reasonLabels[item.ReasonType]||item.ReasonType}:</strong> ${escapeHtml(item.Description||"Không có mô tả.")}</p><small>${escapeHtml(item.ReporterName)} · ${escapeHtml(item.SetTitle||"Bộ từ đã xóa")} · ${formatDate(item.CreatedAt)}</small>${item.Status==="Pending"?`<div class="approval-actions"><button class="button button-success small" onclick="processReport(${item.CardReportId},'Resolved')">Đã xử lý</button><button class="button button-danger small" onclick="processReport(${item.CardReportId},'Rejected')">Bỏ qua</button></div>`:""}</article>`).join("");
  }catch(error){showError(host,error.message)}}
async function processReport(id,status){const adminNote=prompt("Ghi chú xử lý (có thể để trống):")||"";await apiPut(`/card-reports/admin/${id}/status`,{status,adminNote});loadCardReports()}
document.addEventListener("DOMContentLoaded",loadCardReports);
