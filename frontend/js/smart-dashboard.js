function percent(value, target) {
  return target ? Math.min(Math.round(value / target * 100), 100) : (value ? 100 : 0);
}
async function loadSmartDashboard() {
  if (!requireAuth()) return;
  try {
    const data = await apiGet("/smart-learning/dashboard");
    document.getElementById("current-streak").textContent = data.currentStreak;
    document.getElementById("longest-streak").textContent = `Streak dài nhất: ${data.longestStreak} ngày`;
    document.getElementById("smart-stats").innerHTML = `
      <article class="smart-stat primary-stat"><span class="icon">🔥</span><strong>${data.currentStreak} ngày</strong><span>Streak hiện tại</span></article>
      <article class="smart-stat"><span class="icon">🏆</span><strong>${data.longestStreak} ngày</strong><span>Streak dài nhất</span></article>
      <article class="smart-stat"><span class="icon">⚠️</span><strong>${data.difficultCardsCount} từ</strong><span>Từ khó của tôi</span></article>
      <article class="smart-stat"><span class="icon">⏰</span><strong>${data.dueReviewCardsCount} từ</strong><span>Đến hạn ôn hôm nay</span></article>
      <article class="smart-stat"><span class="icon">🧠</span><strong>${data.totalRememberedCards} từ</strong><span>Đã nhớ tốt</span></article>
      <article class="smart-stat"><span class="icon">✨</span><strong>${data.todayNewCardsStudied}/${data.dailyNewCardsTarget}</strong><span>Từ mới hôm nay</span></article>
      <article class="smart-stat"><span class="icon">↻</span><strong>${data.todayReviewCardsStudied}/${data.dailyReviewTarget}</strong><span>Lượt ôn hôm nay</span></article>
      <article class="smart-stat"><span class="icon">✓</span><strong>${data.todayQuizCompleted}/${data.dailyQuizTarget}</strong><span>Quiz hôm nay</span></article>`;
    document.getElementById("goal-progress").innerHTML = [
      ["Từ mới", data.todayNewCardsStudied, data.dailyNewCardsTarget],
      ["Ôn tập", data.todayReviewCardsStudied, data.dailyReviewTarget],
      ["Quiz", data.todayQuizCompleted, data.dailyQuizTarget]
    ].map(([label, value, target]) => `<div class="goal-row"><label>${label}</label><div class="goal-bar"><span style="width:${percent(value,target)}%"></span></div><strong>${value}/${target}</strong></div>`).join("");
  } catch (error) {
    showMessage("smart-message", "Không tải được dữ liệu. Vui lòng kiểm tra backend.", "error");
    console.error(error);
  }
}
document.addEventListener("DOMContentLoaded", loadSmartDashboard);
