let sentenceData;
let sentenceIndex = 0;
let sentenceCorrect = 0;
let sentenceWrong = 0;
let sentenceScore = 0;
let sentenceStartedAt = 0;
let sentenceTimer;
let availableWords = [];
let answerWords = [];
let sentenceAnswered = false;
let sentenceSaved = false;

function sentenceSetId() {
  return Number(new URLSearchParams(location.search).get("setId"));
}
function shuffleSentence(items) {
  return [...items].sort(() => Math.random() - 0.5);
}
function sentenceElapsed() {
  return Math.max(0, Math.floor((Date.now() - sentenceStartedAt) / 1000));
}
function sentenceTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function normalizeSentence(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/g, "");
}
function updateSentenceMetrics() {
  document.getElementById("sentence-time").textContent = sentenceTime(sentenceElapsed());
  document.getElementById("sentence-score").textContent = sentenceScore;
}

async function loadSentenceGame() {
  if (!requireAuth()) return;
  const setId = sentenceSetId();
  if (!setId) return showMessage("sentence-message", "Thiếu setId của trò chơi.", "error");
  try {
    sentenceData = await apiGet(`/games/sentence-order/${setId}`);
    if (!sentenceData.questions.length) {
      document.getElementById("sentence-content").innerHTML = '<div class="empty">List này chưa có ví dụ để chơi game sắp xếp câu. Hãy thêm Example cho flashcard.<br><br><a class="button button-light" href="games.html">Về trang trò chơi</a></div>';
      return;
    }
    sentenceStartedAt = Date.now();
    prepareSentence();
    sentenceTimer = setInterval(updateSentenceMetrics, 1000);
  } catch (error) {
    document.getElementById("sentence-content").innerHTML = "";
    showMessage("sentence-message", "Không tải được dữ liệu trò chơi. Vui lòng kiểm tra backend.", "error");
    console.error(error);
  }
}
function prepareSentence() {
  const words = sentenceData.questions[sentenceIndex].example.trim().split(/\s+/)
    .map((text, index) => ({ id: `${sentenceIndex}-${index}`, text }));
  availableWords = shuffleSentence(words);
  answerWords = [];
  sentenceAnswered = false;
  renderSentenceQuestion();
}
function renderSentenceQuestion() {
  const item = sentenceData.questions[sentenceIndex];
  document.getElementById("sentence-content").innerHTML = `
    <div class="game-topbar"><div><span class="kicker">🧩 XẾP CÂU</span><h1>Sắp xếp câu</h1><p>${escapeHtml(sentenceData.setTitle)}</p></div><div class="game-metrics"><div class="metric"><strong id="sentence-time">${sentenceTime(sentenceElapsed())}</strong><span>⏱️ Thời gian</span></div><div class="metric"><strong id="sentence-score">${sentenceScore}</strong><span>Điểm</span></div><div class="metric"><strong>${sentenceIndex + 1}/${sentenceData.questions.length}</strong><span>Tiến độ</span></div></div></div>
    <section class="sentence-card"><div class="progress-track"><span style="width:${(sentenceIndex + 1) / sentenceData.questions.length * 100}%"></span></div><div class="sentence-context"><span class="kicker">TỪ VỰNG CHÍNH</span><h2>${escapeHtml(item.term)}</h2><p>${escapeHtml(item.definition)}</p></div><span class="sentence-label">SẮP XẾP CÂU CỦA BẠN</span><div id="answer-zone" class="sentence-zone answer-zone"></div><span class="sentence-label">CÁC TỪ BỊ XÁO TRỘN</span><div id="available-zone" class="sentence-zone"></div><div id="sentence-feedback"></div><div id="sentence-actions" class="game-actions" style="margin-top:20px"><button class="button button-primary" onclick="checkSentence()">Kiểm tra</button><button class="button button-light" onclick="clearSentenceAnswer()">Xóa đáp án</button><button class="button button-light" onclick="skipSentence()">Bỏ qua</button></div></section>`;
  renderWordZones();
}
function renderWordZones() {
  document.getElementById("available-zone").innerHTML = availableWords.length
    ? availableWords.map((word) => `<button class="word-chip" onclick="addWord('${word.id}')">${escapeHtml(word.text)}</button>`).join("")
    : '<span style="color:var(--muted)">Đã dùng hết các từ</span>';
  document.getElementById("answer-zone").innerHTML = answerWords.length
    ? answerWords.map((word) => `<button class="word-chip" onclick="removeWord('${word.id}')">${escapeHtml(word.text)}</button>`).join("")
    : '<span style="color:var(--muted)">Nhấn các từ bên dưới để tạo câu</span>';
}
function addWord(id) {
  if (sentenceAnswered) return;
  const index = availableWords.findIndex((word) => word.id === id);
  if (index < 0) return;
  answerWords.push(availableWords.splice(index, 1)[0]);
  renderWordZones();
}
function removeWord(id) {
  if (sentenceAnswered) return;
  const index = answerWords.findIndex((word) => word.id === id);
  if (index < 0) return;
  availableWords.push(answerWords.splice(index, 1)[0]);
  renderWordZones();
}
function clearSentenceAnswer() {
  if (sentenceAnswered) return;
  availableWords = shuffleSentence([...availableWords, ...answerWords]);
  answerWords = [];
  renderWordZones();
}
function renderSentenceFeedback(item, isCorrect) {
  const sentenceMeaning = item.exampleMeaning && item.exampleMeaning.trim()
    ? item.exampleMeaning
    : "Chưa có nghĩa tiếng Việt cho câu này.";
  const stateClass = isCorrect ? "correct" : "wrong";
  const status = isCorrect
    ? "&#9989; Ch&iacute;nh x&aacute;c!"
    : "&#10060; Ch&#432;a &#273;&uacute;ng.";
  const sentenceLabel = isCorrect
    ? "C&acirc;u &#273;&uacute;ng:"
    : "C&acirc;u &#273;&uacute;ng l&agrave;:";

  document.getElementById("sentence-feedback").innerHTML = `
    <div class="sentence-feedback ${stateClass}">
      <div class="feedback-status">${status}</div>
      <div><strong>${sentenceLabel}</strong> ${escapeHtml(item.example)}</div>
      <div class="sentence-meaning"><strong>Ngh&#297;a c&#7843; c&acirc;u:</strong> ${escapeHtml(sentenceMeaning)}</div>
    </div>`;
  document.getElementById("sentence-actions").innerHTML =
    '<button class="button button-primary" onclick="nextSentence()">C&acirc;u ti&#7871;p theo &rarr;</button>';
}
function checkSentence() {
  if (sentenceAnswered) return;
  if (!answerWords.length) {
    return showMessage(
      "sentence-message",
      "Hãy sắp xếp câu trước khi kiểm tra.",
      "error"
    );
  }

  showMessage("sentence-message", "", "");
  const item = sentenceData.questions[sentenceIndex];
  const isCorrect = normalizeSentence(answerWords.map((word) => word.text).join(" "))
    === normalizeSentence(item.example);

  sentenceAnswered = true;
  if (isCorrect) {
    sentenceCorrect++;
    sentenceScore += 10;
    updateSentenceMetrics();
  } else {
    sentenceWrong++;
  }
  renderSentenceFeedback(item, isCorrect);
}
function skipSentence() {
  if (sentenceAnswered) return;
  sentenceWrong++;
  sentenceAnswered = true;
  renderSentenceFeedback(sentenceData.questions[sentenceIndex], false);
}
function nextSentence() {
  sentenceIndex++;
  if (sentenceIndex < sentenceData.questions.length) prepareSentence();
  else finishSentenceGame();
}
async function finishSentenceGame() {
  clearInterval(sentenceTimer);
  const seconds = sentenceElapsed();
  if (!sentenceSaved) {
    sentenceSaved = true;
    try {
      await apiPost("/games/result", {
        setId: sentenceData.setId, gameType: "sentence_order", score: sentenceScore,
        totalQuestions: sentenceData.questions.length, correctAnswers: sentenceCorrect,
        wrongAnswers: sentenceWrong, timeSpentSeconds: seconds
      });
    } catch (error) {
      showMessage("sentence-message", `Đã chơi xong nhưng chưa lưu được kết quả: ${error.message}`, "error");
    }
  }
  document.getElementById("sentence-content").innerHTML = sentenceResultHtml(seconds);
}
function sentenceResultHtml(seconds) {
  return `<section class="game-result"><div class="game-result-icon">🏆</div><h1>Sắp xếp câu</h1><div class="game-score">${sentenceScore} điểm</div><div class="game-result-stats"><div><strong>✅ ${sentenceCorrect}</strong><span>Đúng</span></div><div><strong>❌ ${sentenceWrong}</strong><span>Sai</span></div><div><strong>⏱️ ${sentenceTime(seconds)}</strong><span>Thời gian</span></div></div><div class="game-actions"><button class="button button-primary" onclick="location.reload()">Chơi lại</button><a class="button button-light" href="games.html">Về trang trò chơi</a><a class="button button-light" href="game-results.html">Xem lịch sử</a></div></section>`;
}
document.addEventListener("DOMContentLoaded", loadSentenceGame);
