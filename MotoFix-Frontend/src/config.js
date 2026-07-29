






export const API_HOST = import.meta.env.VITE_API_HOST
    || `${window.location.protocol}//${window.location.hostname}:5050`;

export const API_BASE_AUTH   = `${API_HOST}/api/auth`;
export const API_BASE_USER   = `${API_HOST}/api/user`;
export const API_BASE_ADMIN  = `${API_HOST}/api/admin`;
export const API_BASE_PAY    = `${API_HOST}/api/payment`;
export const SOCKET_URL      = API_HOST;
