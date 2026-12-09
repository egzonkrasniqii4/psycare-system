import axios from "axios";
import { isLoginPath, lastLoginPath } from "../utils/loginPaths";

const ACCESS = "psycare_access";
const REFRESH = "psycare_refresh";

/**
 * Tokens live in sessionStorage (this tab) and are mirrored to localStorage
 * so a new tab (e.g. "Shiko raportin") still has the same login.
 */
function syncTokenMirrors() {
  // New tab: adopt tokens from localStorage.
  if (!sessionStorage.getItem(ACCESS) && localStorage.getItem(ACCESS)) {
    sessionStorage.setItem(ACCESS, localStorage.getItem(ACCESS));
    const refresh = localStorage.getItem(REFRESH);
    if (refresh) sessionStorage.setItem(REFRESH, refresh);
  }
  // Existing tab after deploy: publish session tokens so print tabs work without re-login.
  if (sessionStorage.getItem(ACCESS) && !localStorage.getItem(ACCESS)) {
    localStorage.setItem(ACCESS, sessionStorage.getItem(ACCESS));
    const refresh = sessionStorage.getItem(REFRESH);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  }
}

syncTokenMirrors();

export const tokenStore = {
  get access() {
    return sessionStorage.getItem(ACCESS) || localStorage.getItem(ACCESS);
  },
  get refresh() {
    return sessionStorage.getItem(REFRESH) || localStorage.getItem(REFRESH);
  },
  set(access, refresh) {
    sessionStorage.setItem(ACCESS, access);
    localStorage.setItem(ACCESS, access);
    if (refresh) {
      sessionStorage.setItem(REFRESH, refresh);
      localStorage.setItem(REFRESH, refresh);
    }
  },
  clear() {
    sessionStorage.removeItem(ACCESS);
    sessionStorage.removeItem(REFRESH);
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

const isPublicAuth = (url) => url.includes("/auth/token/") || url.includes("/auth/phone/");

api.interceptors.request.use((config) => {
  const token = tokenStore.access;
  const url = config.url || "";
  if (token && !isPublicAuth(url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config || {};
    const url = original.url || "";
    if (error.response?.status !== 401 || original._retry || isPublicAuth(url)) {
      return Promise.reject(error);
    }
    if (!tokenStore.refresh) {
      return Promise.reject(error);
    }
    original._retry = true;
    try {
      refreshPromise =
        refreshPromise ||
        axios.post(`${api.defaults.baseURL}/auth/token/refresh/`, { refresh: tokenStore.refresh });
      const { data } = await refreshPromise;
      refreshPromise = null;
      tokenStore.set(data.access, data.refresh || tokenStore.refresh);
      original.headers = original.headers || {};
      original.headers.Authorization = `Bearer ${data.access}`;
      return api(original);
    } catch (refreshError) {
      refreshPromise = null;
      tokenStore.clear();
      if (!isLoginPath(window.location.pathname)) {
        window.location.assign(lastLoginPath());
      }
      return Promise.reject(refreshError);
    }
  },
);

export function errorMessage(error) {
  const data = error?.response?.data;
  if (!data) return "Nuk u arrit lidhja me serverin.";
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail)) return String(data.detail[0]);
  if (typeof data === "object") {
    for (const value of Object.values(data)) {
      if (Array.isArray(value) && value.length) return String(value[0]);
      if (typeof value === "string") return value;
    }
  }
  return "Kërkesa dështoi.";
}

export default api;
