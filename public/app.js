const TOKEN_KEY = "graduation_token";
const THEME_KEY = "graduation_theme";

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function getTheme() {
  return localStorage.getItem(THEME_KEY) || "dark";
}

function applyTheme(theme) {
  const normalized = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", normalized);
  localStorage.setItem(THEME_KEY, normalized);
}

function getThemeLabel(theme) {
  return theme === "light" ? "Dark Mode" : "Light Mode";
}

function formatRelativeTime(inputDate) {
  const date = new Date(inputDate);
  if (Number.isNaN(date.getTime())) return "-";

  const now = Date.now();
  const diffMs = now - date.getTime();
  const sec = Math.max(1, Math.floor(diffMs / 1000));

  if (sec < 60) return `${sec} detik yang lalu`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} menit yang lalu`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} jam yang lalu`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day} hari yang lalu`;
  const month = Math.floor(day / 30);
  if (month < 12) return `${month} bulan yang lalu`;
  const year = Math.floor(month / 12);
  return `${year} tahun yang lalu`;
}

function createThemeToggle() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-toggle-floating";
  const current = getTheme();
  button.textContent = getThemeLabel(current);
  button.addEventListener("click", () => {
    const next = getTheme() === "light" ? "dark" : "light";
    applyTheme(next);
    button.textContent = getThemeLabel(next);
  });
  return button;
}

function escapeHtml(value = "") {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function apiFetch(url, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(url, { ...options, headers });
  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    data = {};
  }

  if (!response.ok) {
    const message = data.error || "Request gagal.";
    if (response.status === 401) {
      clearToken();
    }
    throw new Error(message);
  }
  return data;
}

async function requireAuth() {
  const token = getToken();
  if (!token) {
    location.href = "/index.html";
    return null;
  }

  try {
    return await apiFetch("/api/auth/me");
  } catch (error) {
    location.href = "/index.html";
    return null;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  applyTheme(getTheme());
  const existing = document.querySelector(".theme-toggle-floating");
  if (!existing) {
    document.body.appendChild(createThemeToggle());
  }
});
