let studySet;
let studyCards = [];
let studyIndex = 0;
let studyAnswers = {};
let flipped = false;

async function loadStudy() {
  if (!requireAuth()) return;
  const id = getQueryId();
  if (!id) {
    document.getElementById("study-content").innerHTML = '<div class="empty" style="max-width:820px;margin:auto">Hãy chọn một bộ từ ở trang <a href="explore.html" style="color:var(--blue)">Khám phá</a> để bắt đầu học.</div>';
    return;
  }
  try {
    studySet = await apiGet(`/sets/detail/${id}`);
    studyCards = await apiGet(`/sets/detail/${id}/cards`);
    if (!studyCards.length) return document.getElementById("study-content").innerHTML = '<div class="empty" style="max-width:820px;margin:auto">Bộ từ chưa có flashcard.</div>';
    renderStudy();
  } catch (error) { showMessage("study-message", error.message, "error"); }
}

function renderStudy() {
  const card = studyCards[studyIndex];
  document.getElementById("study-content").innerHTML = `
    <div class="study-top"><a href="set-detail.html?id=${studySet.SetId}">← ${escapeHtml(studySet.Title)}</a><strong>${studyIndex + 1}/${studyCards.length}</strong></div>
    <div class="study-progress progress-track"><span style="width:${(studyIndex + 1) / studyCards.length * 100}%"></span></div>
    <div id="flashcard" class="flashcard ${flipped ? "flipped" : ""}" onclick="toggleFlip()"><div class="flashcard-inner">
      <div class="flash-face flash-front"><span class="card-hint">NHẤN ĐỂ LẬT THẺ</span><h1>${escapeHtml(card.Term)}</h1><p>${escapeHtml(card.Pronunciation || "")}</p><span class="pill">${escapeHtml(card.PartOfSpeech || "word")}</span><button class="sound" style="position:absolute;right:28px;top:28px" onclick="event.stopPropagation();speakWord(decodeURIComponent('${encodeURIComponent(card.Term)}'))">🔊</button></div>
      <div class="flash-face flash-back"><span class="card-hint">ĐỊNH NGHĨA</span><h2>${escapeHtml(card.Definition)}</h2><p>“${escapeHtml(card.Example || "")}”</p><img src="${escapeHtml(card.ImageUrl || DEFAULT_WORD_IMAGE)}" onerror="this.src='${DEFAULT_WORD_IMAGE}'" alt="${escapeHtml(card.Term)}"></div>
    </div></div>
    <div class="study-helper">Bạn nhớ từ này ở mức nào?</div>
    <div class="study-controls rating-controls">
      <button class="button rating-forgot large" onclick="rateStudyCard(false,1)">Không nhớ</button>
      <button class="button rating-fuzzy large" onclick="rateStudyCard(false,2)">Hơi nhớ</button>
      <button class="button rating-know large" onclick="rateStudyCard(true,3)">Nhớ</button>
      <button class="button rating-certain large" onclick="rateStudyCard(true,4)">Rất chắc</button>
    </div>`;
}
function toggleFlip() { flipped = !flipped; document.getElementById("flashcard").classList.toggle("flipped", flipped); }
function markCard(remembered) {
  rateStudyCard(remembered, remembered ? 3 : 1);
}
function rateStudyCard(remembered, rememberLevel) {
  const card = studyCards[studyIndex];
  studyAnswers[studyIndex] = remembered;
  apiPost("/smart-learning/review-result", {
    cardId: card.CardId,
    result: remembered ? "remembered" : "forgot",
    rememberLevel
  }).catch((error) => console.warn("Không cập nhật được smart learning:", error.message));
  if (studyIndex === studyCards.length - 1) finishStudy();
  else { studyIndex++; flipped = false; renderStudy(); }
}
function nextCard() { if (studyIndex === studyCards.length - 1) finishStudy(); else { studyIndex++; flipped = false; renderStudy(); } }
async function finishStudy() {
  const remembered = Object.values(studyAnswers).filter(Boolean).length;
  const forgotten = studyCards.length - remembered;
  try { await apiPost("/progress", { setId: studySet.SetId, totalCards: studyCards.length, rememberedCards: remembered, notRememberedCards: forgotten }); }
  catch (error) { showMessage("study-message", error.message, "error"); }
  document.getElementById("study-content").innerHTML = `<div class="result-box"><div class="feature-icon" style="margin:auto">✓</div><h1 style="margin-top:20px">Hoàn thành lượt học!</h1><p>Bạn đã đi hết ${studyCards.length} flashcard.</p><div class="result-stats"><div><strong>${remembered}</strong><span>Đã nhớ</span></div><div><strong>${forgotten}</strong><span>Chưa nhớ</span></div></div><div class="button-row" style="justify-content:center"><button class="button button-light" onclick="restartStudy()">↻ Học lại</button><a class="button button-primary" href="quiz.html?id=${studySet.SetId}">Làm quiz →</a></div></div>`;
}
function restartStudy() { studyIndex = 0; studyAnswers = {}; flipped = false; renderStudy(); }
document.addEventListener("DOMContentLoaded", loadStudy);
