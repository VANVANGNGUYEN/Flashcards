function memoryDots(level) {
  return `<span class="level-dots">${[1,2,3,4].map((item) => `<i class="${item <= level ? "on" : ""}"></i>`).join("")}</span>`;
}
function renderDifficultCard(card) {
  return `<article class="word-card"><div class="word-body"><div class="word-head"><div class="word-title"><h3>${escapeHtml(card.Term)}</h3><span class="word-type">${escapeHtml(card.PartOfSpeech || "word")}</span><span class="pronunciation">${escapeHtml(card.Pronunciation || "")}</span></div><button class="sound" onclick="speakWord(decodeURIComponent('${encodeURIComponent(card.Term)}'))">🔊</button></div><div class="definition">${escapeHtml(card.Definition)}</div><p class="example">“${escapeHtml(card.Example || "")}”</p><div class="memory-meta"><span>List: ${escapeHtml(card.SetTitle)}</span><span>Sai: ${card.WrongCount}</span><span>Đúng: ${card.CorrectCount}</span><span>Mức nhớ: ${memoryDots(card.RememberLevel)}</span><span>Ôn lại: ${formatDate(card.NextReviewAt)}</span></div><div class="button-row"><a class="button button-primary small" href="review-today.html?cardId=${card.CardId}">Ôn từ này</a><button class="button button-success small" onclick="masterCard(${card.CardId})">Đã thuộc</button></div></div><img src="${escapeHtml(card.ImageUrl || DEFAULT_WORD_IMAGE)}" alt="${escapeHtml(card.Term)}" onerror="this.src='${DEFAULT_WORD_IMAGE}'"></article>`;
}
async function loadDifficultCards() {
  if (!requireAuth()) return;
  try {
    const cards = await apiGet("/smart-learning/difficult-cards");
    document.getElementById("difficult-list").innerHTML = cards.length ? cards.map(renderDifficultCard).join("") : '<div class="empty">Tuyệt! Bạn chưa có từ khó nào. Hãy tiếp tục học để hệ thống cá nhân hóa lịch ôn.</div>';
  } catch (error) {
    document.getElementById("difficult-list").innerHTML = "";
    showMessage("difficult-message", "Không tải được dữ liệu. Vui lòng kiểm tra backend.", "error");
    console.error(error);
  }
}
async function masterCard(cardId) {
  try {
    await apiPost("/smart-learning/review-result", { cardId, result: "remembered", rememberLevel: 4 });
    loadDifficultCards();
  } catch (error) { showMessage("difficult-message", error.message, "error"); }
}
document.addEventListener("DOMContentLoaded", loadDifficultCards);
