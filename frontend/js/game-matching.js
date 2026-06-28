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
  return Number(new URLSearchParams(location.search).get("setId") || new URLSearchParams(location.search).get("id"));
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
  if (!setId) return showMessage("matching-message", "Thieu setId cua tro choi.", "error");
  try {
    const set = await apiGet(`/sets/detail/${setId}`);
    const cards = await apiGet(`/sets/detail/${setId}/cards`);
    const questions = cards
      .filter((card) => card.Term && card.Definition)
      .slice(0, 12)
      .map((card) => ({ cardId: Number(card.CardId), term: card.Term, definition: card.Definition }));
    matchingData = { setId, setTitle: set.Title || `Set ${setId}`, questions };
    if (matchingData.questions.length < 2) {
      document.getElementById("matching-content").innerHTML = '<div class="empty">Bo tu nay chua du the de choi.<br><br><a class="button button-light" href="games.html">Ve trang tro choi</a></div>';
      return;
    }
    renderMatchingBoard();
    matchingStartedAt = Date.now();
    matchingTimer = setInterval(updateMatchingMetrics, 1000);
  } catch (error) {
    document.getElementById("matching-content").innerHTML = "";
    showMessage("matching-message", error.message || "Khong tai duoc du lieu tro choi.", "error");
    console.error(error);
  }
}

function renderMatchingBoard() {
  const definitions = shuffle(matchingData.questions);
  document.getElementById("matching-content").innerHTML = `
    <div class="game-topbar"><div><span class="kicker">GHEP CAP</span><h1>Noi tu Anh - Viet</h1><p>${escapeHtml(matchingData.setTitle)}</p></div><div class="game-metrics"><div class="metric"><strong id="matching-time">0:00</strong><span>Thoi gian</span></div><div class="metric"><strong id="matching-score">0</strong><span>Diem</span></div><div class="metric"><strong>${matchingData.questions.length}</strong><span>So cap</span></div></div></div>
    <div class="progress-track game-progress"><span id="matching-progress" style="width:0%"></span></div>
    <section class="matching-board"><div class="match-column"><h3>TU TIENG ANH</h3>${matchingData.questions.map((item) => `<button id="term-${item.cardId}" class="match-item" onclick="chooseTerm(${item.cardId})">${escapeHtml(item.term)}</button>`).join("")}</div><div class="match-column"><h3>NGHIA TIENG VIET</h3>${definitions.map((item) => `<button id="definition-${item.cardId}" class="match-item" onclick="chooseDefinition(${item.cardId})">${escapeHtml(item.definition)}</button>`).join("")}</div></section>`;
}
function chooseTerm(cardId) {
  if (matchedIds.has(cardId)) return;
  selectedTermId = cardId;
  document.querySelectorAll('[id^="term-"]').forEach((button) => button.classList.remove("selected"));
  document.getElementById(`term-${cardId}`).classList.add("selected");
}
function chooseDefinition(cardId) {
  if (matchedIds.has(cardId)) return;
  if (!selectedTermId) return showMessage("matching-message", "Hay chon mot tu tieng Anh truoc.", "error");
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
    document.getElementById("matching-progress").style.width = `${matchedIds.size / matchingData.questions.length * 100}%`;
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
    apiPost("/games/result", {
      setId: matchingData.setId, gameType: "matching", score: matchingScore,
      totalQuestions: matchingData.questions.length, correctAnswers: matchingCorrect,
      wrongAnswers: matchingWrong, timeSpentSeconds: seconds
    }).catch((error) => console.warn("Game result API is not available yet:", error.message));
  }
  document.getElementById("matching-content").innerHTML = gameResultHtml("Noi tu Anh - Viet", matchingScore, matchingCorrect, matchingWrong, seconds);
}
function gameResultHtml(title, score, correct, wrong, seconds) {
  return `<section class="game-result"><div class="game-result-icon">*</div><h1>${title}</h1><div class="game-score">${score} diem</div><div class="game-result-stats"><div><strong>${correct}</strong><span>Ðung</span></div><div><strong>${wrong}</strong><span>Sai</span></div><div><strong>${timerText(seconds)}</strong><span>Thoi gian</span></div></div><div class="game-actions"><button class="button button-primary" onclick="location.reload()">Choi lai</button><a class="button button-light" href="games.html">Ve trang tro choi</a><a class="button button-light" href="game-results.html">Xem lich su</a></div></section>`;
}
document.addEventListener("DOMContentLoaded", loadMatchingGame);