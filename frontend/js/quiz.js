let questions = [];
let questionIndex = 0;
let correctCount = 0;
let answering = false;

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function buildLocalQuiz(cards) {
  const usable = cards.filter((card) => card.Term && card.Definition);
  return shuffle(usable).slice(0, 10).map((card) => {
    const distractors = shuffle(usable.filter((item) => item.CardId !== card.CardId))
      .slice(0, 3)
      .map((item) => item.Definition);
    return {
      cardId: card.CardId,
      term: card.Term,
      correctAnswer: card.Definition,
      options: shuffle([card.Definition, ...distractors])
    };
  }).filter((question) => question.options.length >= 2);
}

async function loadQuiz() {
  if (!requireAuth()) return;
  const id = getQueryId();
  if (!id) return document.getElementById("quiz-content").innerHTML = '<div class="empty" style="max-width:740px;margin:auto">Hay chon bo tu truoc khi lam quiz.</div>';
  try {
    const cards = await apiGet(`/sets/detail/${id}/cards`);
    questions = buildLocalQuiz(cards);
    if (!questions.length) return document.getElementById("quiz-content").innerHTML = '<div class="empty" style="max-width:740px;margin:auto">Chua du tu de tao quiz.</div>';
    renderQuestion();
  } catch (error) {
    showMessage("quiz-message", error.message, "error");
  }
}
function renderQuestion() {
  const item = questions[questionIndex];
  answering = false;
  document.getElementById("quiz-content").innerHTML = `<div class="quiz-box"><div class="quiz-head"><span>Cau ${questionIndex + 1}/${questions.length}</span><strong>${correctCount} cau dung</strong></div><div class="progress-track" style="margin-top:13px"><span style="width:${(questionIndex + 1) / questions.length * 100}%"></span></div><div class="question"><p>Chon nghia dung cua tu:</p><h1>${escapeHtml(item.term)}</h1></div><div class="answers">${item.options.map((option, index) => `<button id="answer-${index}" class="answer" onclick="selectAnswer(${index},decodeURIComponent('${encodeURIComponent(option)}'))">${escapeHtml(option)}</button>`).join("")}</div></div>`;
}
function selectAnswer(index, option) {
  if (answering) return; answering = true;
  const item = questions[questionIndex];
  if (option === item.correctAnswer) correctCount++;
  item.options.forEach((answer, i) => {
    const button = document.getElementById(`answer-${i}`);
    if (answer === item.correctAnswer) button.classList.add("correct");
    else if (i === index) button.classList.add("wrong");
  });
  setTimeout(() => { questionIndex++; questionIndex < questions.length ? renderQuestion() : finishQuiz(); }, 700);
}
async function finishQuiz() {
  const score = Math.round(correctCount / questions.length * 100);
  apiPost("/quiz/result", { setId: getQueryId(), score, totalQuestions: questions.length, correctAnswers: correctCount, wrongAnswers: questions.length - correctCount })
    .catch((error) => console.warn("Quiz result API is not available yet:", error.message));
  document.getElementById("quiz-content").innerHTML = `<div class="result-box"><div class="feature-icon" style="margin:auto">*</div><h1 style="margin-top:20px">Ket qua quiz</h1><h2 style="font-size:48px;color:var(--blue);margin:20px">${score}%</h2><p>Ban tra loi dung <strong>${correctCount}/${questions.length}</strong> cau.</p><div class="button-row" style="justify-content:center"><a class="button button-light" href="study.html?id=${getQueryId()}">On flashcard</a><button class="button button-primary" onclick="location.reload()">Lam lai quiz</button></div></div>`;
}
document.addEventListener("DOMContentLoaded", loadQuiz);