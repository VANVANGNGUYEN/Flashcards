let profileData;

function profileAvatar(data) {
  return data.AvatarUrl
    ? `<img src="${escapeHtml(data.AvatarUrl)}" alt="${escapeHtml(data.FullName)}" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="profile-avatar-fallback" hidden>${escapeHtml(data.FullName.charAt(0).toUpperCase())}</span>`
    : `<span class="profile-avatar-fallback">${escapeHtml(data.FullName.charAt(0).toUpperCase())}</span>`;
}

function renderProfile(data) {
  profileData = data;
  document.getElementById("profile-header").innerHTML = `
    <div class="profile-avatar">${profileAvatar(data)}</div>
    <div><span class="pill">${escapeHtml(data.Role)}</span><h1>${escapeHtml(data.FullName)}</h1>
      <p>${escapeHtml(data.Email)} · Tham gia ${new Date(data.CreatedAt).toLocaleDateString("vi-VN")}</p></div>`;
  const stats = [
    ["List đã tạo", data.totalSets], ["Flashcard", data.totalCards],
    ["Game đã chơi", data.totalGamePlayed], ["Quiz đã làm", data.totalQuizTaken],
    ["Tổng điểm", data.totalPoints], ["Streak hiện tại", `${data.currentStreak} ngày`],
    ["Streak dài nhất", `${data.longestStreak} ngày`], ["Từ đã nhớ", data.rememberedCards],
    ["Từ khó", data.difficultCards]
  ];
  document.getElementById("profile-stats").innerHTML = stats.map(([label, value]) =>
    `<article class="profile-stat"><span>${label}</span><strong>${value}</strong></article>`).join("");
  const form = document.getElementById("profile-form");
  form.fullName.value = data.FullName;
  form.avatarUrl.value = data.AvatarUrl || "";
}

async function loadProfile() {
  if (!requireAuth()) return;
  try { renderProfile(await apiGet("/profile/me")); loadProfileBadges(); }
  catch (error) { showError(document.getElementById("profile-header"), error.message); }
}

async function loadProfileBadges() {
  const host = document.getElementById("profile-badges");
  if (!host) return;
  try {
    await apiPost("/badges/check", {});
    const badges = await apiGet("/badges/my");
    const earned = badges.filter((badge) => badge.IsEarned).slice(0, 6);
    host.innerHTML = earned.length
      ? earned.map((badge) => `<article class="mini-badge"><span>${escapeHtml(badge.Icon || "🏅")}</span><strong>${escapeHtml(badge.BadgeName)}</strong></article>`).join("")
      : `<div class="empty">Bạn chưa có huy hiệu. Học một chút hôm nay nào.</div>`;
  } catch {
    host.innerHTML = "";
  }
}

async function updateProfile(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const user = await apiPut("/profile/me", {
      fullName: form.fullName.value.trim(),
      avatarUrl: form.avatarUrl.value.trim()
    });
    const sessionUser = getCurrentUser();
    saveSession(localStorage.getItem("flashcards_token"), { ...sessionUser, ...user });
    window.showToast?.("Đã cập nhật hồ sơ.", "success");
    loadProfile();
    renderHeader();
  } catch (error) { window.showToast?.(error.message, "error"); }
}

async function changePassword(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.newPassword.value !== form.confirmPassword.value) {
    return window.showToast?.("Mật khẩu nhập lại chưa khớp.", "warning");
  }
  try {
    await apiPut("/profile/change-password", {
      oldPassword: form.oldPassword.value,
      newPassword: form.newPassword.value
    });
    form.reset();
    window.showToast?.("Đổi mật khẩu thành công.", "success");
  } catch (error) { window.showToast?.(error.message, "error"); }
}

document.addEventListener("DOMContentLoaded", () => {
  loadProfile();
  document.getElementById("profile-form").addEventListener("submit", updateProfile);
  document.getElementById("password-form").addEventListener("submit", changePassword);
});
