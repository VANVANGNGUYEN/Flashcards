function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("flashcards_user")) || null;
  } catch {
    return null;
  }
}

function saveSession(token, user) {
  localStorage.setItem("flashcards_token", token);
  localStorage.setItem("flashcards_user", JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem("flashcards_token");
  localStorage.removeItem("flashcards_user");
}

function logout() {
  clearSession();
  window.location.href = "index.html";
}

function requireAuth() {
  if (!localStorage.getItem("flashcards_token") || !getCurrentUser()) {
    const next = encodeURIComponent(location.pathname.split("/").pop() + location.search);
    sessionStorage.setItem("flashcards_pending_toast", JSON.stringify({
      message: "Vui lòng đăng nhập để tiếp tục.",
      type: "warning"
    }));
    location.href = `login.html?next=${next}`;
    return false;
  }
  return true;
}

function requireAdmin() {
  const user = getCurrentUser();
  if (!requireAuth()) return false;
  if (user?.Role !== "Admin") {
    location.href = "index.html";
    return false;
  }
  return true;
}

async function handleLogin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector("button[type='submit']");
  showMessage("auth-message", "", "");
  submit.disabled = true;
  try {
    const data = await apiPost("/auth/login", {
      email: form.email.value.trim(),
      password: form.password.value
    });
    saveSession(data.token, data.user);
    queueToast("Đăng nhập thành công.", "success");
    const next = new URLSearchParams(location.search).get("next");
    location.href = next || (data.user.Role === "Admin" ? "admin.html" : "index.html");
  } catch (error) {
    showMessage("auth-message", error.message, "error");
  } finally {
    submit.disabled = false;
  }
}

async function handleRegister(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector("button[type='submit']");
  showMessage("auth-message", "", "");
  submit.disabled = true;
  try {
    await apiPost("/auth/register", {
      fullName: form.fullName.value.trim(),
      email: form.email.value.trim(),
      password: form.password.value
    });
    showMessage("auth-message", "Đăng ký thành công. Đang chuyển tới trang đăng nhập...", "success");
    window.showToast?.("Tạo tài khoản thành công.", "success");
    setTimeout(() => { location.href = "login.html"; }, 700);
  } catch (error) {
    showMessage("auth-message", error.message, "error");
  } finally {
    submit.disabled = false;
  }
}
