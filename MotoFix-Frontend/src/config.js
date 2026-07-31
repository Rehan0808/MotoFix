// src/config.js
// ── Global dynamic backend URL ─────────────────────────────────────────────────
// Automatically uses the same hostname the browser loaded the app from.
// • localhost:5173  → backend at 192.168.1.100:5050
// • 192.168.1.106:5173 → backend at 192.168.1.106:5050  (works with Burp)
// Override by setting VITE_API_HOST in .env (e.g. for production)

export const API_HOST = import.meta.env.VITE_API_HOST
    || `${window.location.protocol}//${window.location.hostname}:5050`;

export const API_BASE_AUTH   = `${API_HOST}/api/auth`;
export const API_BASE_USER   = `${API_HOST}/api/user`;
export const API_BASE_ADMIN  = `${API_HOST}/api/admin`;
export const API_BASE_PAY    = `${API_HOST}/api/payment`;
export const SOCKET_URL      = API_HOST;
