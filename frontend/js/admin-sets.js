async function loadAdminSets() {
  if (!requireAdmin()) return;
  try {
    const sets = await apiGet("/admin/sets");
    document.getElementById("sets-body").innerHTML = sets.map((set) => `<tr><td><strong>${escapeHtml(set.Title)}</strong><small>#${set.SetId}</small></td><td>${escapeHtml(set.AuthorName)}</td><td>${set.CardCount}</td><td><span class="status ${set.IsHidden ? "locked" : "active"}">${set.IsHidden ? "Đang ẩn" : "Hiển thị"}</span></td><td><div class="table-actions"><button class="button button-light small" onclick="toggleSet(${set.SetId},${set.IsHidden ? "false" : "true"})">${set.IsHidden ? "Hiện" : "Ẩn"}</button><button class="button button-danger small" onclick="removeSet(${set.SetId})">Xóa</button></div></td></tr>`).join("");
  } catch (error) { showMessage("admin-sets-message", error.message, "error"); }
}
async function toggleSet(id, isHidden) { try { await apiPut(`/admin/sets/${id}/hide`, { isHidden }); loadAdminSets(); } catch (error) { showMessage("admin-sets-message", error.message, "error"); } }
async function removeSet(id) { if (!confirm("Xóa vĩnh viễn bộ từ này?")) return; try { await apiDelete(`/admin/sets/${id}`); loadAdminSets(); } catch (error) { showMessage("admin-sets-message", error.message, "error"); } }
document.addEventListener("DOMContentLoaded", loadAdminSets);
