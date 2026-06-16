function gameTypeLabel(type) {
  return {
    matching: "Nối từ Anh - Việt",
    sentence_order: "Sắp xếp câu",
    fill_blank: "Điền từ vào chỗ trống",
    listening_typing: "Nghe và nhập từ"
  }[type] || type;
}
function formatGameTime(seconds) {
  const value = Number(seconds || 0);
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}
async function loadGameResults() {
  if (!requireAuth()) return;
  try {
    const results = await apiGet("/games/my-results");
    document.getElementById("results-body").innerHTML = results.length ? results.map((item) => `
      <tr>
        <td><strong>${escapeHtml(item.SetTitle || "Bộ từ đã xóa")}</strong></td>
        <td class="game-type">${gameTypeLabel(item.GameType)}</td>
        <td>${item.Score}</td><td>✅ ${item.CorrectAnswers}</td><td>❌ ${item.WrongAnswers}</td>
        <td>⏱️ ${formatGameTime(item.TimeSpentSeconds)}</td>
        <td>${formatDate(item.PlayedAt)}</td>
      </tr>`).join("") : '<tr><td colspan="7"><div class="empty">Bạn chưa có lượt chơi nào.</div></td></tr>';
  } catch (error) {
    showMessage("results-message", "Không tải được dữ liệu trò chơi. Vui lòng kiểm tra backend.", "error");
    console.error(error);
  }
}
document.addEventListener("DOMContentLoaded", loadGameResults);
