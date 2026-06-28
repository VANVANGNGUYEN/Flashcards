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

  function readableMessage(message) {
    if (!message) return "";
    if (typeof message === "string") return message;
    if (message instanceof Error) return message.message;
    if (typeof message === "object") {
      return message.message || message.Message || message.error || message.status || JSON.stringify(message, null, 2);
    }
    return String(message);
  }

  window.showToast = function showToast(message, type = "info") {
    const text = readableMessage(message);
    if (!text) return;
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
    toast.querySelector(".toast-message").textContent = text;
    toast.querySelector(".toast-close").onclick = () => toast.remove();
    getToastHost().appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 220);
    }, 3600);
  };
})();
