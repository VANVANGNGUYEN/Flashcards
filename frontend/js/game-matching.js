let matchingData;
let selectedTermId = 0;
let matchedIds = new Set();
let matchingCorrect = 0;
let matchingWrong = 0;
let matchingScore = 0;
let matchingStartedAt = 0;
let matchingTimer;
let matchingSaved = false;

function gameSetId() {
  return Number(new URLSearchParams(location.search).get("setId"));
}
function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}
function elapsedSeconds(startedAt) {
  return Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
}
function timerText(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function updateMatchingMetrics() {
  document.getElementById("matching-score").textContent = matchingScore;
  document.getElementById("matching-time").textContent = timerText(elapsedSeconds(matchingStartedAt));
}

async function loadMatchingGame() {
  if (!requireAuth()) return;
  const setId = gameSetId();
  if (!setId) return showMessage("matching-message", "Thiếu setId của trò chơi.", "error");
  try {
    matchingData = await apiGet(`/games/matching/${setId}`);
    if (matchingData.questions.length < 2) {
      document.getElementById("matching-content").innerHTML = '<div class="empty">List này chưa đủ dữ liệu để chơi game nối từ. Hãy thêm ít nhất 2 từ.<br><br><a class="button button-light" href="games.html">Về trang trò chơi</a></div>';
      return;
    }
    renderMatchingBoard();
    matchingStartedAt = Date.now();
    matchingTimer = setInterval(updateMatchingMetrics, 1000);
  } catch (error) {
    document.getElementById("matching-content").innerHTML = "";
    showMessage("matching-message", "Không tải được dữ liệu trò chơi. Vui lòng kiểm tra backend.", "error");
    console.error(error);
  }
}

function renderMatchingBoard() {
  const definitions = shuffle(matchingData.questions);
  document.getElementById("matching-content").innerHTML = `
    <div class="game-topbar"><div><span class="kicker">🔗 GHÉP CẶP</span><h1>Nối từ Anh - Việt</h1><p>${escapeHtml(matchingData.setTitle)}</p></div><div class="game-metrics"><div class="metric"><strong id="matching-time">0:00</strong><span>⏱️ Thời gian</span></div><div class="metric"><strong id="matching-score">0</strong><span>Điểm</span></div><div class="metric"><strong>${matchingData.questions.length}</strong><span>Số cặp</span></div></div></div>
    <div class="progress-track game-progress"><span id="matching-progress" style="width:0%"></span></div>
    <section class="matching-board"><div class="match-column"><h3>TỪ TIẾNG ANH</h3>${matchingData.questions.map((item) => `<button id="term-${item.cardId}" class="match-item" onclick="chooseTerm(${item.cardId})">${escapeHtml(item.term)}</button>`).join("")}</div><div class="match-column"><h3>NGHĨA TIẾNG VIỆT</h3>${definitions.map((item) => `<button id="definition-${item.cardId}" class="match-item" onclick="chooseDefinition(${item.cardId})">${escapeHtml(item.definition)}</button>`).join("")}</div></section>`;
}
function chooseTerm(cardId) {
  if (matchedIds.has(cardId)) return;
  selectedTermId = cardId;
  document.querySelectorAll('[id^="term-"]').forEach((button) => button.classList.remove("selected"));
  document.getElementById(`term-${cardId}`).classList.add("selected");
}
function chooseDefinition(cardId) {
  if (matchedIds.has(cardId)) return;
  if (!selectedTermId) {
    return showMessage("matching-message", "Hãy chọn một từ tiếng Anh trước.", "error");
  }
  showMessage("matching-message", "", "");
  const termButton = document.getElementById(`term-${selectedTermId}`);
  const definitionButton = document.getElementById(`definition-${cardId}`);
  if (selectedTermId === cardId) {
    matchedIds.add(cardId);
    matchingCorrect++;
    matchingScore += 10;
    termButton.className = "match-item correct";
    definitionButton.className = "match-item correct";
    termButton.disabled = true;
    definitionButton.disabled = true;
    selectedTermId = 0;
    updateMatchingMetrics();
    document.getElementById("matching-progress").style.width =
      `${matchedIds.size / matchingData.questions.length * 100}%`;
    if (matchedIds.size === matchingData.questions.length) finishMatchingGame();
  } else {
    matchingWrong++;
    termButton.classList.add("wrong");
    definitionButton.classList.add("wrong");
    setTimeout(() => {
      termButton.classList.remove("wrong", "selected");
      definitionButton.classList.remove("wrong");
    }, 450);
    selectedTermId = 0;
  }
}
async function finishMatchingGame() {
  clearInterval(matchingTimer);
  const seconds = elapsedSeconds(matchingStartedAt);
  if (!matchingSaved) {
    matchingSaved = true;
    try {
      await apiPost("/games/result", {
        setId: matchingData.setId, gameType: "matching", score: matchingScore,
        totalQuestions: matchingData.questions.length, correctAnswers: matchingCorrect,
        wrongAnswers: matchingWrong, timeSpentSeconds: seconds
      });
    } catch (error) {
      showMessage("matching-message", `Đã chơi xong nhưng chưa lưu được kết quả: ${error.message}`, "error");
    }
  }
  document.getElementById("matching-content").innerHTML = gameResultHtml(
    "Nối từ Anh - Việt", matchingScore, matchingCorrect, matchingWrong, seconds
  );
}
function gameResultHtml(title, score, correct, wrong, seconds) {
  return `<section class="game-result"><div class="game-result-icon">🏆</div><h1>${title}</h1><div class="game-score">${score} điểm</div><div class="game-result-stats"><div><strong>✅ ${correct}</strong><span>Đúng</span></div><div><strong>❌ ${wrong}</strong><span>Sai</span></div><div><strong>⏱️ ${timerText(seconds)}</strong><span>Thời gian</span></div></div><div class="game-actions"><button class="button button-primary" onclick="location.reload()">Chơi lại</button><a class="button button-light" href="games.html">Về trang trò chơi</a><a class="button button-light" href="game-results.html">Xem lịch sử</a></div></section>`;
}
document.addEventListener("DOMContentLoaded", loadMatchingGame);
