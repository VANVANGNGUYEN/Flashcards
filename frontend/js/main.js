const DEFAULT_WORD_IMAGE = "assets/images/default-word.jpg";

(function loadToastComponent() {
  if (document.querySelector('script[src$="js/toast.js"]')) return;
  const script = document.createElement("script");
  script.src = "js/toast.js";
  document.head.appendChild(script);
})();

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function getQueryId() {
  return Number(new URLSearchParams(location.search).get("id"));
}

function showMessage(id, text, type = "error") {
  const element = document.getElementById(id);
  if (!element) return;
  element.textContent = text;
  element.className = text ? `message ${type}` : "message hidden";
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString("vi-VN") : "Chưa có";
}

function setLoading(element, text = "Đang tải dữ liệu...") {
  if (!element) return;
  element.innerHTML = `
    <div class="state-card loading-state">
      <span class="spinner" aria-hidden="true"></span>
      <strong>${escapeHtml(text)}</strong>
      <small>Chỉ mất một chút thôi.</small>
    </div>`;
}

function showEmpty(container, message, actionText = "", actionUrl = "") {
  if (!container) return;
  container.innerHTML = `
    <div class="state-card empty-state">
      <span class="state-icon">◇</span>
      <strong>${escapeHtml(message)}</strong>
      ${actionText && actionUrl
        ? `<a class="button button-primary small" href="${escapeHtml(actionUrl)}">${escapeHtml(actionText)}</a>`
        : ""}
    </div>`;
}

function showError(container, message) {
  if (!container) return;
  container.innerHTML = `
    <div class="state-card error-state">
      <span class="state-icon">!</span>
      <strong>Không thể tải dữ liệu</strong>
      <small>${escapeHtml(message)}</small>
      <button class="button button-light small" type="button" onclick="location.reload()">Thử lại</button>
    </div>`;
}

function queueToast(message, type = "info") {
  sessionStorage.setItem("flashcards_pending_toast", JSON.stringify({ message, type }));
}

function showPendingToast() {
  const raw = sessionStorage.getItem("flashcards_pending_toast");
  if (!raw) return;
  sessionStorage.removeItem("flashcards_pending_toast");
  try {
    const toast = JSON.parse(raw);
    setTimeout(() => window.showToast?.(toast.message, toast.type), 80);
  } catch {
    // Ignore malformed client-side notification data.
  }
}

function renderSetCard(set, actions = "") {
  return `
    <article class="set-card">
      <div class="set-card-accent"></div>
      <div class="set-card-top">
        <span class="pill">${escapeHtml(set.CategoryName || "Tổng hợp")}</span>
        <span class="study-count">${Number(set.StudyCount || 0).toLocaleString("vi-VN")} lượt học</span>
      </div>
      <h3>${escapeHtml(set.Title)}</h3>
      <p>${escapeHtml(set.Description || "Bộ từ vựng giúp bạn học hiệu quả mỗi ngày.")}</p>
      <div class="set-meta">
        <span><strong>${set.CardCount || 0}</strong> từ</span>
        <span>Tác giả: <strong>${escapeHtml(set.AuthorName || "Flashcards")}</strong></span>
      </div>
      <div class="card-actions">
        <a class="button button-primary small" href="study.html?id=${set.SetId}">Học ngay</a>
        <a class="button button-light small" href="set-detail.html?id=${set.SetId}">Chi tiết</a>
        ${actions}
      </div>
    </article>`;
}

function speakWord(term) {
  if (!("speechSynthesis" in window)) {
    window.showToast?.("Trình duyệt không hỗ trợ phát âm.", "warning");
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(term);
  utterance.lang = "en-US";
  speechSynthesis.speak(utterance);
}

function userInitial(user) {
  return (user?.FullName || user?.Email || "U").trim().charAt(0).toUpperCase();
}

function applyTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme === "dark" ? "dark" : "light";
}

function toggleTheme() {
  const next = document.body.classList.contains("dark") ? "light" : "dark";
  localStorage.setItem("theme", next);
  applyTheme(next);
  const button = document.getElementById("theme-toggle");
  if (button) button.textContent = next === "dark" ? "☀" : "◐";
}

function renderHeader() {
  const host = document.getElementById("site-header");
  if (!host) return;
  const user = getCurrentUser();
  const page = location.pathname.split("/").pop() || "index.html";
  const links = [
    ["index.html", "Trang chủ"],
    ["explore.html", "Khám phá"],
    ["my-sets.html", "List của tôi"],
    ["text-to-flashcards.html", "Tạo từ đoạn văn"],
    ["games.html", "Trò chơi"],
    ["practice-test.html", "Kiểm tra"],
    ["groups.html", "Nhóm học"],
    ["missions.html", "Nhiệm vụ"],
    ["badges.html", "Huy hiệu"],
    ["learning-report.html", "Báo cáo"],
    ["smart-dashboard.html", "Ôn thông minh"],
    ["learning-dashboard.html", "Phân tích"],
    ["progress.html", "Tiến độ"],
    ["leaderboard.html", "Xếp hạng"]
  ];
  if (user?.Role === "Admin") links.push(["admin.html", "Admin"]);
  const dark = localStorage.getItem("theme") === "dark";
  applyTheme(dark ? "dark" : "light");

  host.innerHTML = `
    <header class="site-header">
      <div class="header-inner">
        <a class="brand" href="index.html" aria-label="Flashcards">
          <span class="brand-mark">F</span>
          <span>Flashcards</span>
        </a>
        <button id="menu-toggle" class="menu-toggle" type="button" aria-label="Mở menu" aria-expanded="false">☰</button>
        <div id="header-menu" class="header-menu">
          <nav>${links.map(([href, label]) =>
            `<a class="${page === href ? "active" : ""}" href="${href}">${label}</a>`).join("")}</nav>
          <div class="account-menu">
            <button id="theme-toggle" class="icon-button" type="button" aria-label="Đổi giao diện">${dark ? "☀" : "◐"}</button>
            ${user ? `
              <a class="notification-link" href="notifications.html" title="Thông báo">
                <span>Thông báo</span>
                <strong id="notification-count" class="notification-count hidden">0</strong>
              </a>
              <a class="profile-link" href="profile.html" title="Trang cá nhân">
                <span class="user-avatar">${escapeHtml(userInitial(user))}</span>
                <span class="user-chip">${escapeHtml(user.FullName)}</span>
              </a>
              <button class="button button-light small" id="logout-button" type="button">Đăng xuất</button>`
              : `<a href="login.html">Đăng nhập</a>
                 <a class="button button-primary small" href="register.html">Đăng ký</a>`}
          </div>
        </div>
      </div>
    </header>`;

  const menu = document.getElementById("header-menu");
  const menuButton = document.getElementById("menu-toggle");
  menuButton.onclick = () => {
    const open = menu.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
  };
  document.getElementById("theme-toggle").onclick = toggleTheme;
  document.getElementById("logout-button")?.addEventListener("click", () => {
    clearSession();
    window.showToast?.("Đã đăng xuất.", "info");
    setTimeout(() => { location.href = "index.html"; }, 150);
  });
  if (user) loadNotificationCount();
  enhanceAdminNav();
}

async function loadNotificationCount() {
  try {
    const data = await apiGet("/notifications/unread-count");
    const badge = document.getElementById("notification-count");
    if (!badge) return;
    badge.textContent = data.unreadCount > 99 ? "99+" : data.unreadCount;
    badge.classList.toggle("hidden", !data.unreadCount);
  } catch {
    // Keep the header usable if this optional request fails.
  }
}

function enhanceAdminNav() {
  const nav = document.querySelector(".admin-nav");
  if (!nav) return;
  [
    ["admin-pending-sets.html", "Duyệt bộ từ"],
    ["admin-card-reports.html", "Báo lỗi thẻ"],
    ["admin-analytics.html", "Phân tích"]
  ].forEach(([href, label]) => {
    if (nav.querySelector(`a[href="${href}"]`)) return;
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    if ((location.pathname.split("/").pop() || "") === href) link.className = "active";
    nav.appendChild(link);
  });
}

async function loadHomeFeatured() {
  const grid = document.getElementById("featured-sets");
  if (!grid) return;
  setLoading(grid, "Đang tải các list nổi bật...");
  try {
    const sets = await apiGet("/sets/public");
    if (!sets.length) {
      showEmpty(grid, "Chưa có list công khai.", "Tạo list đầu tiên", "create-set.html");
      return;
    }
    grid.innerHTML = sets.slice(0, 3).map((set) => renderSetCard(set)).join("");
  } catch (error) {
    showError(grid, error.message);
  }
}

async function loadHomeMissions() {
  const host = document.getElementById("home-missions");
  if (!host || !getCurrentUser()) return;
  try {
    const missions = await apiGet("/missions/today");
    host.innerHTML = `<section class="section container"><div class="section-heading"><div><span class="kicker">HÔM NAY</span><h2>Nhiệm vụ học tập</h2></div><a class="button button-light small" href="missions.html">Xem tất cả</a></div><div class="sets-grid">${missions.slice(0,3).map((m)=>`<article class="set-card"><div class="set-card-accent"></div><span class="pill">${m.IsCompleted ? "Hoàn thành" : "Đang làm"}</span><h3>${escapeHtml(m.MissionName)}</h3><p>${escapeHtml(m.Description || "")}</p><div class="progress-track"><span style="width:${Math.min(100, Number(m.CurrentValue)*100/Number(m.TargetValue || 1))}%"></span></div><div class="set-meta"><span>${m.CurrentValue}/${m.TargetValue}</span><span>+${m.RewardPoints} điểm</span></div></article>`).join("")}</div></section>`;
  } catch {
    host.innerHTML = "";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  renderHeader();
  showPendingToast();
  loadHomeFeatured();
  loadHomeMissions();
});
