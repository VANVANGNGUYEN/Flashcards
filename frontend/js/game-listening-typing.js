let listeningData;
let listeningIndex = 0;
let listeningCorrect = 0;
let listeningWrong = 0;
let listeningScore = 0;
let listeningStartedAt = 0;
let listeningTimer;
let listeningAnswered = false;

const listeningSetId = () => Number(new URLSearchParams(location.search).get("setId"));
const listeningElapsed = () => Math.max(0, Math.floor((Date.now() - listeningStartedAt) / 1000));
const listeningTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

async function loadListeningGame() {
  if (!requireAuth()) return;
  try {
    listeningData = await apiGet(`/games/listening-typing/${listeningSetId()}`);
    if (!listeningData.questions.length) {
      showEmpty(document.getElementById("listening-content"), "List này chưa có từ để chơi.", "Chọn game khác", "games.html");
      return;
    }
    listeningStartedAt = Date.now();
    renderListeningQuestion();
    listeningTimer = setInterval(updateListeningMetrics, 1000);
  } catch (error) { showError(document.getElementById("listening-content"), error.message); }
}

function updateListeningMetrics() {
  document.getElementById("listening-time")?.replaceChildren(listeningTime(listeningElapsed()));
  document.getElementById("listening-score")?.replaceChildren(String(listeningScore));
}

function speakListeningWord() {
  const term = listeningData.questions[listeningIndex].term;
  if (!("speechSynthesis" in window)) return window.showToast?.("Trình duyệt không hỗ trợ phát âm.", "warning");
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(term);
  utterance.lang = "en-US";
  utterance.rate = 0.85;
  speechSynthesis.speak(utterance);
}

function renderListeningQuestion() {
  listeningAnswered = false;
  const item = listeningData.questions[listeningIndex];
  document.getElementById("listening-content").innerHTML = `
    <div class="game-topbar"><div><span class="kicker">🎧 LUYỆN NGHE</span><h1>Nghe và nhập từ</h1><p>${escapeHtml(listeningData.setTitle)}</p></div><div class="game-metrics"><div class="metric"><strong id="listening-time">${listeningTime(listeningElapsed())}</strong><span>Thời gian</span></div><div class="metric"><strong id="listening-score">${listeningScore}</strong><span>Điểm</span></div><div class="metric"><strong>${listeningIndex + 1}/${listeningData.questions.length}</strong><span>Tiến độ</span></div></div></div>
    <div class="progress-track game-progress"><span style="width:${(listeningIndex + 1) / listeningData.questions.length * 100}%"></span></div>
    <section class="sentence-card advanced-game-card listening-card">
      <button class="listen-button" onclick="speakListeningWord()">🔊<span>Nghe từ</span></button>
      <div class="hint-card"><span>Nghĩa tiếng Việt</span><strong>${escapeHtml(item.definition)}</strong></div>
      <input id="listening-answer" class="game-answer-input" autocomplete="off" placeholder="Nhập từ bạn nghe được..." onkeydown="if(event.key==='Enter')checkListeningAnswer()">
      <div id="listening-feedback"></div>
      <div id="listening-actions" class="game-actions"><button class="button button-primary" onclick="checkListeningAnswer()">Kiểm tra</button><button class="button button-light" onclick="speakListeningWord()">Nghe lại</button><button class="button button-light" onclick="skipListening()">Bỏ qua</button></div>
    </section>`;
  setTimeout(speakListeningWord, 250);
  document.getElementById("listening-answer").focus();
}

function renderListeningFeedback(correct) {
  const item = listeningData.questions[listeningIndex];
  document.getElementById("listening-feedback").innerHTML = `
    <div class="sentence-feedback ${correct ? "correct" : "wrong"}">
      <div class="feedback-status">${correct ? "✅ Chính xác!" : "❌ Chưa đúng."}</div>
      <div><strong>Từ đúng:</strong> ${escapeHtml(item.term)} ${item.pronunciation ? `· ${escapeHtml(item.pronunciation)}` : ""}</div>
      ${item.example ? `<div><strong>Ví dụ:</strong> ${escapeHtml(item.example)}</div>` : ""}
      ${item.example ? `<div class="sentence-meaning"><strong>Nghĩa cả câu:</strong> ${escapeHtml(item.exampleMeaning)}</div>` : `<div><strong>Nghĩa:</strong> ${escapeHtml(item.definition)}</div>`}
    </div>`;
  document.getElementById("listening-answer").disabled = true;
  document.getElementById("listening-actions").innerHTML = '<button class="button button-primary" onclick="nextListening()">Câu tiếp theo →</button><button class="button button-light" onclick="speakListeningWord()">Nghe lại</button>';
}

function checkListeningAnswer() {
  if (listeningAnswered) return;
  const answer = document.getElementById("listening-answer").value.trim().toLowerCase();
  if (!answer) return window.showToast?.("Hãy nhập từ bạn nghe được.", "warning");
  listeningAnswered = true;
  const correct = answer === listeningData.questions[listeningIndex].term.trim().toLowerCase();
  if (correct) { listeningCorrect += 1; listeningScore += 10; updateListeningMetrics(); } else listeningWrong += 1;
  renderListeningFeedback(correct);
}

function skipListening() {
  if (listeningAnswered) return;
  listeningAnswered = true;
  listeningWrong += 1;
  renderListeningFeedback(false);
}

function nextListening() {
  listeningIndex += 1;
  if (listeningIndex < listeningData.questions.length) renderListeningQuestion();
  else finishListeningGame();
}

async function finishListeningGame() {
  clearInterval(listeningTimer);
  window.speechSynthesis?.cancel();
  const seconds = listeningElapsed();
  try {
    await apiPost("/games/result", { setId: listeningData.setId, gameType: "listening_typing", score: listeningScore, totalQuestions: listeningData.questions.length, correctAnswers: listeningCorrect, wrongAnswers: listeningWrong, timeSpentSeconds: seconds });
  } catch (error) { window.showToast?.(error.message, "error"); }
  document.getElementById("listening-content").innerHTML = advancedListeningResult(listeningScore, listeningCorrect, listeningWrong, listeningTime(seconds));
}

function advancedListeningResult(score, correct, wrong, time) {
  return `<section class="game-result"><div class="game-result-icon">🎧</div><h1>Nghe và nhập từ</h1><div class="game-score">${score} điểm</div><div class="game-result-stats"><div><strong>✅ ${correct}</strong><span>Đúng</span></div><div><strong>❌ ${wrong}</strong><span>Sai</span></div><div><strong>⏱ ${time}</strong><span>Thời gian</span></div></div><div class="game-actions"><button class="button button-primary" onclick="location.reload()">Chơi lại</button><a class="button button-light" href="games.html">Về trò chơi</a><a class="button button-light" href="game-results.html">Lịch sử</a></div></section>`;
}

document.addEventListener("DOMContentLoaded", loadListeningGame);
