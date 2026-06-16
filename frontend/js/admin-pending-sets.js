async function loadPendingSets() {
  if (!requireAdmin()) return;
  const host = document.getElementById("pending-list");
  setLoading(host, "Đang tải danh sách chờ duyệt...");
  try {
    const sets = await apiGet("/admin/pending-sets");
    if (!sets.length) return showEmpty(host, "Không có bộ từ nào đang chờ duyệt.");
    host.innerHTML = sets.map((set) => `<article class="approval-card"><span class="status pending">Pending</span><h3>${escapeHtml(set.Title)}</h3><p>${escapeHtml(set.Description || "Không có mô tả.")}</p><small>${escapeHtml(set.AuthorName)} · ${set.CardCount} thẻ · ${formatDate(set.CreatedAt)}</small><div class="approval-actions"><a class="button button-light small" href="set-detail.html?id=${set.SetId}">Xem nội dung</a><button class="button button-success small" onclick="reviewSet(${set.SetId},'Approved')">Duyệt</button><button class="button button-danger small" onclick="reviewSet(${set.SetId},'Rejected')">Từ chối</button></div></article>`).join("");
  } catch (error) { showError(host, error.message); }
}
async function reviewSet(id, status) {
  const reason = status === "Rejected" ? prompt("Nhập lý do từ chối:") : "";
  if (status === "Rejected" && reason === null) return;
  await apiPut(`/admin/sets/${id}/approval`, { status, reason });
  window.showToast?.(status === "Approved" ? "Đã duyệt bộ từ." : "Đã từ chối bộ từ.", "success");
  loadPendingSets();
}
document.addEventListener("DOMContentLoaded", loadPendingSets);
