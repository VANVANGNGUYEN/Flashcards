let exploreSets = [];
let exploreQuery = "";

function renderExploreSets() {
  const grid = document.getElementById("sets-grid");
  const categoryId = Number(document.getElementById("category-filter").value || 0);
  const byCategory = categoryId
    ? exploreSets.filter((set) => Number(set.CategoryId) === categoryId)
    : exploreSets;
  const query = exploreQuery.trim().toLowerCase();
  const visible = query
    ? byCategory.filter((set) =>
        [set.Title, set.Description, set.CategoryName, set.AuthorName].some((value) =>
          String(value || "").toLowerCase().includes(query)))
    : byCategory;
  document.getElementById("set-count").textContent = `${visible.length} list`;
  if (!visible.length) {
    showEmpty(grid, "Không tìm thấy list phù hợp.", "Xem tất cả", "explore.html");
    return;
  }
  grid.innerHTML = visible.map((set) => renderSetCard(set)).join("");
}

async function loadExplore(query = "") {
  const grid = document.getElementById("sets-grid");
  setLoading(grid, "Đang tìm các list phù hợp...");
  showMessage("explore-message", "", "");
  try {
    exploreQuery = query;
    exploreSets = await apiGet("/sets/public");
    renderExploreSets();
  } catch (error) {
    showError(grid, error.message);
  }
}

async function loadExploreCategories() {
  try {
    const categories = await apiGet("/sets/meta/categories");
    document.getElementById("category-filter").insertAdjacentHTML(
      "beforeend",
      categories.map((item) =>
        `<option value="${item.CategoryId}">${escapeHtml(item.CategoryName)}</option>`).join("")
    );
  } catch (error) {
    console.warn("Không tải được chủ đề:", error.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadExploreCategories();
  loadExplore();
  document.getElementById("category-filter").addEventListener("change", renderExploreSets);
  document.getElementById("search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    loadExplore(document.getElementById("search-input").value.trim());
  });
});
