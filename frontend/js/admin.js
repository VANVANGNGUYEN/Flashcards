async function loadAdminDashboard() {
  if (!requireAdmin()) return;
  try {
    const data = await apiGet("/admin/dashboard");
    document.getElementById("admin-stats").innerHTML = `
      <article class="stat-card"><span>Total users</span><strong>${data.TotalUsers}</strong></article>
      <article class="stat-card"><span>Total sets</span><strong>${data.TotalSets}</strong></article>
      <article class="stat-card"><span>Total cards</span><strong>${data.TotalCards}</strong></article>
      <article class="stat-card"><span>Total studies</span><strong>${Number(data.TotalStudies || 0).toLocaleString("vi-VN")}</strong></article>
      <article class="stat-card"><span>Pending sets</span><strong>${data.PendingSets}</strong></article>
      <article class="stat-card"><span>Approved sets</span><strong>${data.ApprovedSets}</strong></article>
      <article class="stat-card"><span>Rejected sets</span><strong>${data.RejectedSets}</strong></article>
      <article class="stat-card"><span>Hidden sets</span><strong>${data.HiddenSets}</strong></article>`;
  } catch (error) {
    showMessage("admin-message", error.message || "Khong tai duoc dashboard admin.", "error");
  }
}
document.addEventListener("DOMContentLoaded", loadAdminDashboard);