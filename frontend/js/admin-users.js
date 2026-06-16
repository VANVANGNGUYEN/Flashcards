async function loadAdminUsers() {
  if (!requireAdmin()) return;
  try {
    const users = await apiGet("/admin/users");
    document.getElementById("users-body").innerHTML = users.map((user) => `<tr><td><strong>${escapeHtml(user.FullName)}</strong><small>${escapeHtml(user.Email)}</small></td><td><span class="status ${user.Role.toLowerCase()}">${user.Role}</span></td><td><span class="status ${user.Status.toLowerCase()}">${user.Status}</span></td><td>${formatDate(user.CreatedAt)}</td><td><div class="table-actions"><button class="button button-light small" onclick="changeStatus(${user.UserId},'${user.Status === "Active" ? "Locked" : "Active"}')">${user.Status === "Active" ? "Khóa" : "Mở khóa"}</button><button class="button button-light small" onclick="changeRole(${user.UserId},'${user.Role === "Admin" ? "User" : "Admin"}')">Đổi thành ${user.Role === "Admin" ? "User" : "Admin"}</button></div></td></tr>`).join("");
  } catch (error) { showMessage("admin-users-message", error.message, "error"); }
}
async function changeStatus(id, status) { try { await apiPut(`/admin/users/${id}/status`, { status }); loadAdminUsers(); } catch (error) { showMessage("admin-users-message", error.message, "error"); } }
async function changeRole(id, role) { try { await apiPut(`/admin/users/${id}/role`, { role }); loadAdminUsers(); } catch (error) { showMessage("admin-users-message", error.message, "error"); } }
document.addEventListener("DOMContentLoaded", loadAdminUsers);
