async function loadAdminSets() {
  if (!requireAdmin()) return;
  try {
    const sets = await apiGet("/admin/sets");
    document.getElementById("sets-body").innerHTML = sets.map((set) => `
      <tr>
        <td><strong>${escapeHtml(set.Title)}</strong><small>#${set.SetId} · ${escapeHtml(set.CategoryName || "No category")}</small></td>
        <td>${escapeHtml(set.AuthorName || "Unknown")}</td>
        <td>${set.CardCount || 0}</td>
        <td>
          <span class="status ${set.IsHidden ? "locked" : "active"}">${set.IsHidden ? "Hidden" : "Visible"}</span>
          <span class="status ${(set.ApprovalStatus || "").toLowerCase()}">${escapeHtml(set.ApprovalStatus || "Unknown")}</span>
        </td>
        <td><div class="table-actions">
          <button class="button button-success small" onclick="reviewSet(${set.SetId},'Approved')">Approve</button>
          <button class="button button-light small" onclick="rejectSet(${set.SetId})">Reject</button>
          <button class="button button-light small" onclick="toggleSet(${set.SetId},${set.IsHidden ? "false" : "true"})">${set.IsHidden ? "Show" : "Hide"}</button>
          <button class="button button-danger small" onclick="removeSet(${set.SetId})">Delete</button>
        </div></td>
      </tr>`).join("") || `<tr><td colspan="5"><div class="empty">No sets found.</div></td></tr>`;
  } catch (error) {
    showMessage("admin-sets-message", error.message || "Khong tai duoc danh sach bo tu.", "error");
  }
}
async function toggleSet(id, isHidden) { try { await apiPut(`/admin/sets/${id}/hide`, { isHidden }); loadAdminSets(); } catch (error) { showMessage("admin-sets-message", error.message, "error"); } }
async function reviewSet(id, status, reason = "") { try { await apiPut(`/admin/sets/${id}/approval`, { status, reason }); loadAdminSets(); } catch (error) { showMessage("admin-sets-message", error.message, "error"); } }
async function rejectSet(id) { const reason = prompt("Ly do tu choi:") || "Rejected by admin"; await reviewSet(id, "Rejected", reason); }
async function removeSet(id) { if (!confirm("Xoa vinh vien bo tu nay?")) return; try { await apiDelete(`/admin/sets/${id}`); loadAdminSets(); } catch (error) { showMessage("admin-sets-message", error.message, "error"); } }
document.addEventListener("DOMContentLoaded", loadAdminSets);