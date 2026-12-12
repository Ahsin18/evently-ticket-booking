const API_URL =
  import.meta.env.VITE_API_URL ??
  (typeof window !== "undefined" && window.location.port === "5173" ? "http://127.0.0.1:8000" : "");
const TOKEN_KEY = "evently_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const setToken = (token) => {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
};

export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      search.set(key, String(value).trim());
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function api(path, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith("/auth/")) {
      clearToken();
    }
    const detail = payload.detail;
    const message = Array.isArray(detail)
      ? detail
          .map((item) => {
            const loc = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : "";
            return loc ? `${loc}: ${item.msg}` : item.msg;
          })
          .join(", ")
      : detail || `Request failed (${response.status})`;
    throw new Error(message);
  }

  return payload;
}