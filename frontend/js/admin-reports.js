async function loadAdminReports() {
  if (!requireAdmin()) return;
  try {
    const reports = await apiGet("/admin/reports");
    document.getElementById("reports-list").innerHTML = reports.length ? reports.map((report) => `<article class="report-item"><div><span class="status ${report.Status.toLowerCase()}">${report.Status}</span><h3>${escapeHtml(report.SetTitle)}</h3><p>${escapeHtml(report.Reason)}</p><small>Báo cáo bởi ${escapeHtml(report.ReporterName)} · ${formatDate(report.CreatedAt)}</small></div><button class="button button-light" onclick="changeReport(${report.ReportId},'${report.Status === "Pending" ? "Resolved" : "Pending"}')">${report.Status === "Pending" ? "Đánh dấu đã xử lý" : "Mở lại"}</button></article>`).join("") : '<div class="empty">Chưa có báo cáo nào.</div>';
  } catch (error) { showMessage("admin-reports-message", error.message, "error"); }
}
async function changeReport(id, status) { try { await apiPut(`/admin/reports/${id}/status`, { status }); loadAdminReports(); } catch (error) { showMessage("admin-reports-message", error.message, "error"); } }
document.addEventListener("DOMContentLoaded", loadAdminReports);
