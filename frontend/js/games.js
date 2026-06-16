let selectedGameSetId = 0;

function selectGameSet(id) {
  selectedGameSetId = id;
  document.querySelectorAll(".set-option").forEach((element) => {
    element.classList.toggle("selected", Number(element.dataset.id) === id);
  });
}

function renderGameSets(sets) {
  const host = document.getElementById("game-sets");
  host.innerHTML = sets.length ? sets.map((set) => `
    <label class="set-option" data-id="${set.SetId}" onclick="selectGameSet(${set.SetId})">
      <input type="radio" name="gameSet" value="${set.SetId}">
      <strong>${escapeHtml(set.Title)}</strong>
      <span>${set.CardCount || 0} từ · ${escapeHtml(set.AuthorName || "Bạn")}</span>
    </label>`).join("") : '<div class="empty">Chưa có bộ từ nào để chơi.</div>';
}

async function loadGameSets() {
  try {
    const publicSets = await apiGet("/sets/public");
    let mySets = [];
    if (getCurrentUser()) {
      try { mySets = await apiGet("/sets/my"); } catch (error) { console.warn(error.message); }
    }
    const unique = new Map();
    [...mySets, ...publicSets].forEach((set) => unique.set(set.SetId, set));
    renderGameSets([...unique.values()]);
  } catch (error) {
    document.getElementById("game-sets").innerHTML = "";
    showMessage("games-message", "Không tải được dữ liệu trò chơi. Vui lòng kiểm tra backend.", "error");
    console.error(error);
  }
}

function startGame(type) {
  if (!selectedGameSetId) {
    window.showToast?.("Vui lòng chọn một list từ để bắt đầu.", "warning");
    return;
  }
  if (!requireAuth()) return;
  const pages = {
    matching: "game-matching.html",
    "sentence-order": "game-sentence-order.html",
    "fill-blank": "game-fill-blank.html",
    "listening-typing": "game-listening-typing.html"
  };
  location.href = `${pages[type]}?setId=${selectedGameSetId}`;
}

document.addEventListener("DOMContentLoaded", loadGameSets);
