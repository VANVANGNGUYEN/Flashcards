async function loadAdminDashboard() {
  if (!requireAdmin()) return;
  try {
    const data = await apiGet("/admin/dashboard");
    document.getElementById("admin-stats").innerHTML = `
      <article class="stat-card"><span>Tổng user</span><strong>${data.TotalUsers}</strong></article>
      <article class="stat-card"><span>Tổng list từ</span><strong>${data.TotalSets}</strong></article>
      <article class="stat-card"><span>Tổng flashcard</span><strong>${data.TotalCards}</strong></article>
      <article class="stat-card"><span>Tổng lượt học</span><strong>${Number(data.TotalStudies).toLocaleString("vi-VN")}</strong></article>`;
  } catch (error) { showMessage("admin-message", error.message, "error"); }
}
document.addEventListener("DOMContentLoaded", loadAdminDashboard);
