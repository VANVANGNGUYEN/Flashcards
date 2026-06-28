const STOP_WORDS = new Set(["a","an","and","are","as","at","be","been","but","by","for","from","has","have","he","her","his","i","in","is","it","its","of","on","or","she","that","the","their","they","this","to","was","we","were","with","you","your"]);

async function loadMySetsForGenerator() {
  if (!requireAuth()) return;
  try {
    const sets = await apiGet("/sets/my");
    document.getElementById("target-set").innerHTML = sets.map((set) =>
      `<option value="${set.SetId}">${escapeHtml(set.Title)}</option>`).join("") || "<option value=''>Ban chua co list</option>";
  } catch (error) {
    window.showToast?.(error, "error");
  }
}

function sentenceForWord(text, word) {
  const sentences = String(text || "").match(/[^.!?]+[.!?]?/g) || [];
  return (sentences.find((sentence) => new RegExp(`\\b${word}\\b`, "i").test(sentence)) || "").trim();
}

function analyzeLocally(text) {
  const words = String(text || "").toLowerCase().match(/[a-z][a-z'-]{1,}/g) || [];
  const unique = [...new Set(words)].filter((word) => !STOP_WORDS.has(word)).slice(0, 30);
  return unique.map((word, index) => ({
    candidateId: index + 1,
    word,
    suggestedDefinition: "Can bo sung nghia",
    exampleSentence: sentenceForWord(text, word),
    exampleMeaning: "",
    partOfSpeech: "",
    pronunciation: ""
  }));
}

function renderCandidates(candidates) {
  document.getElementById("candidate-section").classList.remove("hidden");
  document.getElementById("candidate-list").innerHTML = candidates.map((candidate) => `
    <article class="candidate-card" data-id="${candidate.candidateId}">
      <label><input type="checkbox" class="candidate-check" checked></label>
      <div>
        <h3>${escapeHtml(candidate.word)}</h3>
        <div class="candidate-fields">
          <label>Term<input class="term" value="${escapeHtml(candidate.word)}"></label>
          <label>Definition<input class="definition" value="${escapeHtml(candidate.suggestedDefinition)}" placeholder="Nhap nghia tieng Viet"></label>
          <label>Example<input class="example" value="${escapeHtml(candidate.exampleSentence)}"></label>
          <label>Nghia vi du<input class="exampleMeaning" value="${escapeHtml(candidate.exampleMeaning)}" placeholder="Co the bo sung sau"></label>
          <label>Loai tu<input class="partOfSpeech" value="${escapeHtml(candidate.partOfSpeech)}"></label>
          <label>Phien am<input class="pronunciation" value="${escapeHtml(candidate.pronunciation)}"></label>
        </div>
      </div>
    </article>`).join("");
}

async function analyzeText(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!Number(form.setId.value)) return window.showToast?.("Hay chon list de tao flashcard.", "warning");
  const candidates = analyzeLocally(form.sourceText.value);
  if (!candidates.length) return window.showToast?.("Khong tim thay tu tieng Anh phu hop.", "warning");
  renderCandidates(candidates);
  window.showToast?.(`Tim thay ${candidates.length} tu goi y.`, "success");
}

async function createCards() {
  const setId = Number(document.getElementById("target-set").value);
  if (!setId) return window.showToast?.("Hay chon list de tao flashcard.", "warning");

  const cards = [...document.querySelectorAll(".candidate-card")]
    .filter((card) => card.querySelector(".candidate-check").checked)
    .map((card) => ({
      setId,
      term: card.querySelector(".term").value.trim(),
      definition: card.querySelector(".definition").value.trim() || "Can bo sung nghia",
      example: card.querySelector(".example").value.trim(),
      exampleMeaning: card.querySelector(".exampleMeaning").value.trim(),
      partOfSpeech: card.querySelector(".partOfSpeech").value.trim(),
      pronunciation: card.querySelector(".pronunciation").value.trim(),
      imageUrl: ""
    }))
    .filter((card) => card.term);

  if (!cards.length) return window.showToast?.("Hay chon it nhat mot tu.", "warning");

  let created = 0;
  try {
    for (const card of cards) {
      await apiPost("/cards", card);
      created++;
    }
    showMessage("generator-result", `Da tao ${created} flashcard.`, "success");
    window.showToast?.("Da tao flashcard tu doan van.", "success");
  } catch (error) {
    showMessage("generator-result", `Da tao ${created}/${cards.length} flashcard. ${error.message}`, "error");
    window.showToast?.(error, "error");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadMySetsForGenerator();
  document.getElementById("analyze-form").onsubmit = analyzeText;
  document.getElementById("create-cards-button").onclick = createCards;
});