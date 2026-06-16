let reviewCards = [];
let reviewIndex = 0;
let reviewFlipped = false;
let stillDifficult = 0;

async function loadReviewToday() {
  if (!requireAuth()) return;
  try {
    reviewCards = await apiGet("/smart-learning/review-today?limit=20");
    const focus = Number(new URLSearchParams(location.search).get("cardId"));
    if (focus) reviewCards.sort((a, b) => (b.CardId === focus) - (a.CardId === focus));
    if (!reviewCards.length) {
      document.getElementById("review-content").innerHTML = '<div class="result-box"><div style="font-size:42px">🎉</div><h1>Hôm nay bạn chưa có từ cần ôn</h1><p>Hãy học thêm list mới hoặc làm quiz để hệ thống xây dựng lịch ôn.</p><div class="button-row" style="justify-content:center"><a class="button button-primary" href="explore.html">Khám phá bộ từ</a><a class="button button-light" href="smart-dashboard.html">Về dashboard</a></div></div>';
      return;
    }
    renderReviewCard();
  } catch (error) {
    showMessage("review-message", "Không tải được dữ liệu. Vui lòng kiểm tra backend.", "error");
    console.error(error);
  }
}
function renderReviewCard() {
  const card = reviewCards[reviewIndex];
  document.getElementById("review-content").innerHTML = `<div class="study-top"><a href="smart-dashboard.html">← Học thông minh</a><strong>${reviewIndex + 1}/${reviewCards.length}</strong></div><div class="study-progress progress-track"><span style="width:${(reviewIndex + 1) / reviewCards.length * 100}%"></span></div><div id="review-card" class="flashcard ${reviewFlipped ? "flipped" : ""}" onclick="toggleReviewFlip()"><div class="flashcard-inner"><div class="flash-face flash-front"><span class="card-hint">NHẤN ĐỂ LẬT THẺ</span><h1>${escapeHtml(card.Term)}</h1><p>${escapeHtml(card.Pronunciation || "")}</p><span class="pill">${escapeHtml(card.PartOfSpeech || "word")}</span><button class="sound" style="position:absolute;right:28px;top:28px" onclick="event.stopPropagation();speakWord(decodeURIComponent('${encodeURIComponent(card.Term)}'))">🔊</button></div><div class="flash-face flash-back"><span class="card-hint">${escapeHtml(card.SetTitle)}</span><h2>${escapeHtml(card.Definition)}</h2><p>“${escapeHtml(card.Example || "")}”</p><img src="${escapeHtml(card.ImageUrl || DEFAULT_WORD_IMAGE)}" onerror="this.src='${DEFAULT_WORD_IMAGE}'" alt="${escapeHtml(card.Term)}"></div></div></div><div class="review-rating"><button class="button rating-forgot" onclick="rateReview('forgot',1)">Không nhớ</button><button class="button rating-fuzzy" onclick="rateReview('forgot',2)">Hơi nhớ</button><button class="button rating-know" onclick="rateReview('remembered',3)">Nhớ</button><button class="button rating-certain" onclick="rateReview('remembered',4)">Rất chắc</button></div>`;
}
function toggleReviewFlip() { reviewFlipped = !reviewFlipped; document.getElementById("review-card").classList.toggle("flipped", reviewFlipped); }
async function rateReview(result, rememberLevel) {
  const card = reviewCards[reviewIndex];
  try {
    await apiPost("/smart-learning/review-result", { cardId: card.CardId, result, rememberLevel });
    if (result === "forgot") stillDifficult++;
    reviewIndex++;
    reviewFlipped = false;
    if (reviewIndex < reviewCards.length) renderReviewCard(); else finishReview();
  } catch (error) { showMessage("review-message", error.message, "error"); }
}
function finishReview() {
  document.getElementById("review-content").innerHTML = `<div class="result-box"><div style="font-size:42px">🧠</div><h1>Hoàn thành phiên ôn!</h1><div class="result-stats"><div><strong>${reviewCards.length}</strong><span>Số từ đã ôn</span></div><div><strong>${stillDifficult}</strong><span>Vẫn còn khó</span></div></div><div class="button-row" style="justify-content:center"><a class="button button-primary" href="smart-dashboard.html">Về dashboard</a><a class="button button-light" href="difficult-cards.html">Xem từ khó</a></div></div>`;
}
document.addEventListener("DOMContentLoaded", loadReviewToday);
