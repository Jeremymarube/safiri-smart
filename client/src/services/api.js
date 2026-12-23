const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const API_ORIGIN = API_BASE_URL
  ?.replace(/\/(?:api\/v1|api)\/?$/i, "")
  .replace(/\/$/, "");

export const isApiConfigured = Boolean(API_BASE_URL);

function cookieValue(name) {
  if (typeof document === "undefined") return "";
  const cookie = document.cookie
    .split("; ")
    .find((value) => value.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : "";
}

function csrfToken(path) {
  return cookieValue(path.endsWith("/auth/refresh")
    ? "csrf_refresh_token"
    : "csrf_access_token");
}

async function sendRequest(path, options) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  headers.set("Accept", "application/json");
  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const token = csrfToken(path);
    if (token) headers.set("X-CSRF-TOKEN", token);
  }

  const response = await fetch(
    `${API_ORIGIN}${path}`,
    {
      ...options,
      method,
      credentials: "include",
      headers,
    },
  );

  return response;
}

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error("Set NEXT_PUBLIC_API_URL before making API requests.");
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  let response = await sendRequest(normalizedPath, options);
  const isAuthEntry = /\/auth\/(login|register|refresh)$/.test(normalizedPath);
  if (
    response.status === 401 &&
    !isAuthEntry &&
    cookieValue("csrf_refresh_token")
  ) {
    const refresh = await sendRequest("/api/v1/auth/refresh", { method: "POST" });
    response = refresh.ok
      ? await sendRequest(normalizedPath, options)
      : refresh;
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(
      payload?.message || `API request failed (${response.status}).`,
    );
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export function apiFileUrl(path) {
  if (!API_BASE_URL) {
    throw new Error("Set NEXT_PUBLIC_API_URL before loading account files.");
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_ORIGIN}${normalizedPath}`;
}