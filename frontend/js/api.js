const API_BASE_URL = "https://flashcards-kotlin-backend.onrender.com/api";

function toPascalCase(key) {
  return key ? key.charAt(0).toUpperCase() + key.slice(1) : key;
}

function normalizeApiValue(value) {
  if (Array.isArray(value)) return value.map(normalizeApiValue);
  if (!value || typeof value !== "object" || value instanceof Blob || value instanceof FormData) return value;

  const normalized = {};
  for (const [key, rawValue] of Object.entries(value)) {
    const mappedValue = normalizeApiValue(rawValue);
    normalized[key] = mappedValue;
    normalized[toPascalCase(key)] = mappedValue;
  }
  return normalized;
}

function apiErrorMessage(value, fallback = "Yêu cầu thất bại.") {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.message || fallback;
  if (typeof value === "object") {
    return value.message || value.Message || value.error || value.status || JSON.stringify(value, null, 2);
  }
  return String(value);
}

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
    throw new Error(apiErrorMessage(data, `Yêu cầu thất bại (${response.status}).`));
  }
  if (data?.status === "ERROR") {
    throw new Error(apiErrorMessage(data, "Yêu cầu thất bại."));
  }
  if (data?.status === "OK" && Object.prototype.hasOwnProperty.call(data, "data")) {
    return normalizeApiValue(data.data);
  }
  return normalizeApiValue(data);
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
