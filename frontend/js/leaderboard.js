let activeBoard = "points";
const medals = ["🥇", "🥈", "🥉"];

function boardValue(item) {
  if (activeBoard === "streak") return `${item.LongestStreak} ngày`;
  if (activeBoard === "games") return `${item.GamePoints} điểm`;
  return `${item.TotalPoints} điểm`;
}

function boardSubValue(item) {
  if (activeBoard === "streak") return `Hiện tại: ${item.CurrentStreak} ngày`;
  if (activeBoard === "games") return `${item.GamesPlayed} lượt chơi`;
  return `Game: ${item.GamePoints} · Quiz: ${item.QuizPoints} · Học: ${item.StudyPoints}`;
}

function leaderboardAvatar(item) {
  return item.AvatarUrl
    ? `<img src="${escapeHtml(item.AvatarUrl)}" alt="">`
    : `<span>${escapeHtml(item.FullName.charAt(0).toUpperCase())}</span>`;
}

async function loadLeaderboard(board = activeBoard) {
  activeBoard = board;
  const host = document.getElementById("leaderboard-content");
  setLoading(host, "Đang cập nhật thứ hạng...");
  document.querySelectorAll(".leaderboard-tabs button").forEach((button) =>
    button.classList.toggle("active", button.dataset.board === board));
  try {
    const rows = await apiGet(`/leaderboard/${board}`);
    if (!rows.length) return showEmpty(host, "Chưa có dữ liệu xếp hạng.");
    host.innerHTML = `
      <div class="leaderboard-table">
        <div class="leaderboard-head"><span>Hạng</span><span>Người học</span><span>Thành tích</span></div>
        ${rows.map((item, index) => `<article class="leaderboard-row ${index < 3 ? `top-${index + 1}` : ""}">
          <div class="rank">${medals[index] || item.rank}</div>
          <div class="leader-user"><div class="leader-avatar">${leaderboardAvatar(item)}</div><div><strong>${escapeHtml(item.FullName)}</strong><small>${boardSubValue(item)}</small></div></div>
          <strong class="leader-value">${boardValue(item)}</strong>
        </article>`).join("")}
      </div>`;
  } catch (error) { showError(host, error.message); }
}

document.addEventListener("DOMContentLoaded", () => {
  loadLeaderboard();
  document.querySelectorAll(".leaderboard-tabs button").forEach((button) =>
    button.addEventListener("click", () => loadLeaderboard(button.dataset.board)));
});
