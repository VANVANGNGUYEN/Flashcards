async function loadNotifications() {
  if (!requireAuth()) return;
  const host = document.getElementById("notification-list");
  setLoading(host, "Đang tải thông báo...");
  try {
    const items = await apiGet("/notifications");
    if (!items.length) return showEmpty(host, "Bạn chưa có thông báo.");
    host.innerHTML = items.map((item) => `<article class="notification-item ${item.IsRead ? "" : "unread"}"><div><strong>${escapeHtml(item.Title)}</strong><p>${escapeHtml(item.Message)}</p><small>${formatDate(item.CreatedAt)}</small></div><div class="button-row">${item.LinkUrl ? `<a class="button button-primary small" href="${escapeHtml(item.LinkUrl)}" onclick="markRead(${item.NotificationId})">Xem</a>` : ""}${!item.IsRead ? `<button class="button button-light small" onclick="markRead(${item.NotificationId})">Đã đọc</button>` : ""}<button class="button button-danger small" onclick="removeNotification(${item.NotificationId})">Xóa</button></div></article>`).join("");
  } catch (error) {
    showError(host, error.message);
  }
}
async function markRead(id) { await apiPut(`/notifications/${id}/read`, {}); loadNotifications(); loadNotificationCount(); }
async function removeNotification(id) { await apiDelete(`/notifications/${id}`); loadNotifications(); loadNotificationCount(); }
document.addEventListener("DOMContentLoaded", () => {
  loadNotifications();
  document.getElementById("read-all").onclick = async () => {
    await apiPut("/notifications/read-all", {});
    loadNotifications();
    loadNotificationCount();
  };
});
