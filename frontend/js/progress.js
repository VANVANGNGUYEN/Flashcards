async function loadProgress() {
  if (!requireAuth()) return;
  try {
    const items = await apiGet("/progress/my");
    const total = items.reduce((sum, item) => sum + item.TotalCards, 0);
    const remembered = items.reduce((sum, item) => sum + item.RememberedCards, 0);
    const forgotten = items.reduce((sum, item) => sum + item.NotRememberedCards, 0);
    document.getElementById("progress-stats").innerHTML = `<article class="stat-card"><span>Tổng từ đã học</span><strong>${total}</strong></article><article class="stat-card"><span>Đã ghi nhớ</span><strong>${remembered}</strong></article><article class="stat-card"><span>Chưa nhớ</span><strong>${forgotten}</strong></article>`;
    document.getElementById("progress-list").innerHTML = items.length ? items.map((item) => `<a class="progress-row" href="study.html?id=${item.SetId}"><div><h3>${escapeHtml(item.Title)}</h3><small>Học gần nhất: ${formatDate(item.LastStudiedAt)}</small></div><div class="progress-values"><strong>${item.RememberedCards}/${item.TotalCards}</strong><small>đã nhớ</small></div></a>`).join("") : '<div class="empty">Bạn chưa có lượt học nào.</div>';
  } catch (error) {
    console.warn("Progress API is not available yet:", error.message);
    document.getElementById("progress-stats").innerHTML = `<article class="stat-card"><span>Trang thai</span><strong>0</strong></article>`;
    document.getElementById("progress-list").innerHTML = '<div class="empty">Chuc nang dang phat trien.</div>';
  }
}
document.addEventListener("DOMContentLoaded", loadProgress);
