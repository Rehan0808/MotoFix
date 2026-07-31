// api.js
import axios from "axios";
import { API_HOST, API_BASE_AUTH } from "../config";

// ── Dynamic API base URL ───────────────────────────────────────────────────────
// Automatically uses the same hostname the browser is accessing the app from.
// localhost:5173  → API calls go to 192.168.1.100:5050
// 192.168.1.106:5173 → API calls go to 192.168.1.106:5050  (works with Burp proxy)
const API_BASE = API_HOST;
const API_URL = API_BASE_AUTH;

const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true   // sends cookies with every request (needed for CSRF cookie)
});

// ── CSRF Token Management ─────────────────────────────────────────────────────
// Fetches the CSRF token once and caches it in memory.
// The server sets the `x-csrf-secret` cookie and returns the token in the body.
// We then attach the token as `x-csrf-token` header on all mutating requests.

let csrfToken = null;

const fetchCsrfToken = async () => {
    if (csrfToken) return csrfToken;
    try {
        const res = await axios.get(`${API_BASE}/api/auth/csrf-token`, {
            withCredentials: true
        });
        csrfToken = res.data.csrfToken;
        return csrfToken;
    } catch (err) {
        console.warn('[CSRF] Failed to fetch CSRF token:', err.message);
        return null;
    }
};

// ── Request interceptor ───────────────────────────────────────────────────────
const MUTATING_METHODS = ['post', 'put', 'patch', 'delete'];

api.interceptors.request.use(async (config) => {
    // 1. Attach JWT from localStorage (existing logic)
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    // 2. Attach CSRF token for all state-changing requests
    if (MUTATING_METHODS.includes(config.method?.toLowerCase())) {
        const csrf = await fetchCsrfToken();
        if (csrf) {
            config.headers['x-csrf-token'] = csrf;
        }
    }

    return config;
}, (error) => {
    return Promise.reject(error);
});

// ── Response interceptor ──────────────────────────────────────────────────────
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        // If CSRF token expired/invalid (403), clear cached token and retry once
        if (error.response?.status === 403 &&
            error.response?.data?.message?.includes('CSRF')) {
            csrfToken = null; // force re-fetch on next request
        }

        if (error.response && (error.response.status === 401 || error.response.status === 403)) {
            const isAuthRoute = window.location.pathname === '/login' ||
                                window.location.pathname === '/register' ||
                                (error.config && error.config.url && (
                                    error.config.url.includes('/login') ||
                                    error.config.url.includes('/register') ||
                                    error.config.url.includes('/captcha') ||
                                    error.config.url.includes('/verify-otp') ||
                                    error.config.url.includes('/csrf-token')
                                ));
            if (!isAuthRoute) {
                localStorage.clear();
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export { API_BASE };
export default api;