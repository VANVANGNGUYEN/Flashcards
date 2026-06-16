const API_BASE_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
  ? "http://localhost:5000/api"
  : "https://flashcards-backend-jbab.onrender.com/api";

async function apiRequest(url, options = {}) {
  const token = localStorage.getItem("flashcards_token");
  const headers = { ...(options.headers || {}) };
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${url}`, { ...options, headers });
  } catch {
    throw new Error(`Không thể kết nối backend. Hãy kiểm tra server tại ${API_BASE_URL}.`);
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) {
    if (response.status === 401) clearSession();
    throw new Error(data?.message || data || `Yêu cầu thất bại (${response.status}).`);
  }
  return data;
}

function apiGet(url) {
  return apiRequest(url);
}

function apiPost(url, data) {
  return apiRequest(url, { method: "POST", body: JSON.stringify(data) });
}

function apiPut(url, data) {
  return apiRequest(url, { method: "PUT", body: JSON.stringify(data) });
}

function apiDelete(url) {
  return apiRequest(url, { method: "DELETE" });
}

function apiUpload(url, formData) {
  return apiRequest(url, { method: "POST", body: formData });
}
