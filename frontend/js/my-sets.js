async function loadMySets() {
  if (!requireAuth()) return;
  const grid = document.getElementById("my-sets-grid");
  setLoading(grid);
  try {
    const sets = await apiGet("/sets/my");
    if (sets.length) {
      grid.innerHTML = sets.map((set) => renderSetCard(set, `
        <a class="button button-light small" href="create-set.html?id=${set.SetId}">Sửa</a>
        <button class="button button-danger small" onclick="deleteSet(${set.SetId})">Xóa</button>`)).join("");
    } else {
      showEmpty(grid, "Bạn chưa có list nào.", "Tạo list đầu tiên", "create-set.html");
    }
  } catch (error) {
    grid.innerHTML = "";
    showMessage("my-sets-message", error.message, "error");
  }
}
async function deleteSet(id) {
  if (!confirm("Xóa bộ từ và toàn bộ flashcard bên trong?")) return;
  try { await apiDelete(`/sets/${id}`); window.showToast?.("Đã xóa list từ.", "success"); loadMySets(); }
  catch (error) { showMessage("my-sets-message", error.message, "error"); }
}
document.addEventListener("DOMContentLoaded", loadMySets);
