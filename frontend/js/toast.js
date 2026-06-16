(function () {
  function getToastHost() {
    let host = document.getElementById("toast-container");
    if (!host) {
      host = document.createElement("div");
      host.id = "toast-container";
      host.className = "toast-container";
      host.setAttribute("aria-live", "polite");
      document.body.appendChild(host);
    }
    return host;
  }

  window.showToast = function showToast(message, type = "info") {
    if (!message) return;
    const icons = {
      success: "✓",
      error: "!",
      warning: "!",
      info: "i"
    };
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-message"></span>
      <button class="toast-close" type="button" aria-label="Đóng">×</button>`;
    toast.querySelector(".toast-message").textContent = message;
    toast.querySelector(".toast-close").onclick = () => toast.remove();
    getToastHost().appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 220);
    }, 3600);
  };
})();
