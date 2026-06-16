async function loadFavorites() {
  if (!requireAuth()) return;
  const grid = document.getElementById("favorites-grid");
  try {
    const sets = await apiGet("/favorites");
    grid.innerHTML = sets.length ? sets.map((set) => renderSetCard(set, `<button class="button button-danger small" onclick="removeFavorite(${set.SetId})">Bỏ yêu thích</button>`)).join("") : '<div class="empty">Bạn chưa lưu bộ từ nào.</div>';
  } catch (error) { grid.innerHTML = ""; showMessage("favorites-message", error.message, "error"); }
}
async function removeFavorite(id) { try { await apiDelete(`/favorites/${id}`); loadFavorites(); } catch (error) { showMessage("favorites-message", error.message, "error"); } }
document.addEventListener("DOMContentLoaded", loadFavorites);
