let fillData;
let fillIndex = 0;
let fillCorrect = 0;
let fillWrong = 0;
let fillScore = 0;
let fillStartedAt = 0;
let fillTimer;
let fillAnswered = false;

const fillSetId = () => Number(new URLSearchParams(location.search).get("setId"));
const fillElapsed = () => Math.max(0, Math.floor((Date.now() - fillStartedAt) / 1000));
const fillTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const normalizeFill = (value) => String(value || "").trim().toLowerCase();

async function loadFillGame() {
  if (!requireAuth()) return;
  try {
    fillData = await apiGet(`/games/fill-blank/${fillSetId()}`);
    if (!fillData.questions.length) {
      showEmpty(document.getElementById("fill-content"), "List này chưa có ví dụ để chơi game điền từ.", "Chọn game khác", "games.html");
      return;
    }
    fillStartedAt = Date.now();
    renderFillQuestion();
    fillTimer = setInterval(updateFillMetrics, 1000);
  } catch (error) {
    showError(document.getElementById("fill-content"), error.message);
  }
}

function updateFillMetrics() {
  document.getElementById("fill-time")?.replaceChildren(fillTime(fillElapsed()));
  document.getElementById("fill-score")?.replaceChildren(String(fillScore));
}

function renderFillQuestion() {
  fillAnswered = false;
  const item = fillData.questions[fillIndex];
  document.getElementById("fill-content").innerHTML = `
    <div class="game-topbar"><div><span class="kicker">✍️ ĐIỀN TỪ</span><h1>Điền từ vào chỗ trống</h1><p>${escapeHtml(fillData.setTitle)}</p></div><div class="game-metrics"><div class="metric"><strong id="fill-time">${fillTime(fillElapsed())}</strong><span>Thời gian</span></div><div class="metric"><strong id="fill-score">${fillScore}</strong><span>Điểm</span></div><div class="metric"><strong>${fillIndex + 1}/${fillData.questions.length}</strong><span>Tiến độ</span></div></div></div>
    <div class="progress-track game-progress"><span style="width:${(fillIndex + 1) / fillData.questions.length * 100}%"></span></div>
    <section class="sentence-card advanced-game-card">
      <div class="hint-card"><span>Nghĩa từ gợi ý</span><strong>${escapeHtml(item.definition)}</strong></div>
      <div class="blank-sentence">${escapeHtml(item.blankSentence)}</div>
      <input id="fill-answer" class="game-answer-input" autocomplete="off" placeholder="Nhập từ còn thiếu..." onkeydown="if(event.key==='Enter')checkFillAnswer()">
      <div id="fill-feedback"></div>
      <div id="fill-actions" class="game-actions"><button class="button button-primary" onclick="checkFillAnswer()">Kiểm tra</button><button class="button button-light" onclick="skipFill()">Bỏ qua</button></div>
    </section>`;
  document.getElementById("fill-answer").focus();
}

function renderFillFeedback(correct) {
  const item = fillData.questions[fillIndex];
  document.getElementById("fill-feedback").innerHTML = `
    <div class="sentence-feedback ${correct ? "correct" : "wrong"}">
      <div class="feedback-status">${correct ? "✅ Chính xác!" : "❌ Chưa đúng."}</div>
      ${correct ? "" : `<div><strong>Đáp án đúng:</strong> ${escapeHtml(item.term)}</div>`}
      <div><strong>Câu đúng:</strong> ${escapeHtml(item.example)}</div>
      <div class="sentence-meaning"><strong>Nghĩa cả câu:</strong> ${escapeHtml(item.exampleMeaning)}</div>
    </div>`;
  document.getElementById("fill-answer").disabled = true;
  document.getElementById("fill-actions").innerHTML = '<button class="button button-primary" onclick="nextFill()">Câu tiếp theo →</button>';
}

function checkFillAnswer() {
  if (fillAnswered) return;
  const answer = document.getElementById("fill-answer").value;
  if (!answer.trim()) return window.showToast?.("Hãy nhập đáp án trước.", "warning");
  fillAnswered = true;
  const correct = normalizeFill(answer) === normalizeFill(fillData.questions[fillIndex].term);
  if (correct) { fillCorrect += 1; fillScore += 10; updateFillMetrics(); } else fillWrong += 1;
  renderFillFeedback(correct);
}

function skipFill() {
  if (fillAnswered) return;
  fillAnswered = true;
  fillWrong += 1;
  renderFillFeedback(false);
}

function nextFill() {
  fillIndex += 1;
  if (fillIndex < fillData.questions.length) renderFillQuestion();
  else finishFillGame();
}

async function finishFillGame() {
  clearInterval(fillTimer);
  const seconds = fillElapsed();
  try {
    await apiPost("/games/result", { setId: fillData.setId, gameType: "fill_blank", score: fillScore, totalQuestions: fillData.questions.length, correctAnswers: fillCorrect, wrongAnswers: fillWrong, timeSpentSeconds: seconds });
  } catch (error) { window.showToast?.(error.message, "error"); }
  document.getElementById("fill-content").innerHTML = advancedGameResult("Điền từ vào chỗ trống", fillScore, fillCorrect, fillWrong, fillTime(seconds));
}

function advancedGameResult(title, score, correct, wrong, time) {
  return `<section class="game-result"><div class="game-result-icon">🏆</div><h1>${title}</h1><div class="game-score">${score} điểm</div><div class="game-result-stats"><div><strong>✅ ${correct}</strong><span>Đúng</span></div><div><strong>❌ ${wrong}</strong><span>Sai</span></div><div><strong>⏱ ${time}</strong><span>Thời gian</span></div></div><div class="game-actions"><button class="button button-primary" onclick="location.reload()">Chơi lại</button><a class="button button-light" href="games.html">Về trò chơi</a><a class="button button-light" href="game-results.html">Lịch sử</a></div></section>`;
}

document.addEventListener("DOMContentLoaded", loadFillGame);
