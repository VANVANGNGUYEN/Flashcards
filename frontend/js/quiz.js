let questions = [];
let questionIndex = 0;
let correctCount = 0;
let answering = false;

async function loadQuiz() {
  if (!requireAuth()) return;
  const id = getQueryId();
  if (!id) return document.getElementById("quiz-content").innerHTML = '<div class="empty" style="max-width:740px;margin:auto">Hãy chọn bộ từ trước khi làm quiz.</div>';
  try {
    questions = await apiGet(`/quiz/${id}`);
    if (!questions.length) return document.getElementById("quiz-content").innerHTML = '<div class="empty" style="max-width:740px;margin:auto">Chưa đủ từ để tạo quiz.</div>';
    renderQuestion();
  } catch (error) { showMessage("quiz-message", error.message, "error"); }
}
function renderQuestion() {
  const item = questions[questionIndex];
  answering = false;
  document.getElementById("quiz-content").innerHTML = `<div class="quiz-box"><div class="quiz-head"><span>Câu ${questionIndex + 1}/${questions.length}</span><strong>${correctCount} câu đúng</strong></div><div class="progress-track" style="margin-top:13px"><span style="width:${(questionIndex + 1) / questions.length * 100}%"></span></div><div class="question"><p>Chọn nghĩa đúng của từ:</p><h1>${escapeHtml(item.term)}</h1></div><div class="answers">${item.options.map((option, index) => `<button id="answer-${index}" class="answer" onclick="selectAnswer(${index},decodeURIComponent('${encodeURIComponent(option)}'))">${escapeHtml(option)}</button>`).join("")}</div></div>`;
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
  try { await apiPost("/quiz/result", { setId: getQueryId(), score, totalQuestions: questions.length, correctAnswers: correctCount, wrongAnswers: questions.length - correctCount }); }
  catch (error) { showMessage("quiz-message", error.message, "error"); }
  document.getElementById("quiz-content").innerHTML = `<div class="result-box"><div class="feature-icon" style="margin:auto">★</div><h1 style="margin-top:20px">Kết quả quiz</h1><h2 style="font-size:48px;color:var(--blue);margin:20px">${score}%</h2><p>Bạn trả lời đúng <strong>${correctCount}/${questions.length}</strong> câu.</p><div class="button-row" style="justify-content:center"><a class="button button-light" href="study.html?id=${getQueryId()}">Ôn flashcard</a><button class="button button-primary" onclick="location.reload()">Làm lại quiz</button></div></div>`;
}
document.addEventListener("DOMContentLoaded", loadQuiz);
