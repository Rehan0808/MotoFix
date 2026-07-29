
import axios from "axios";
import { API_HOST, API_BASE_AUTH } from "../config";





const API_BASE = API_HOST;
const API_URL = API_BASE_AUTH;

const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true   
});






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


const MUTATING_METHODS = ['post', 'put', 'patch', 'delete'];

api.interceptors.request.use(async (config) => {
    
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    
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


api.interceptors.response.use(
    (response) => response,
    async (error) => {
        
        if (error.response?.status === 403 &&
            error.response?.data?.message?.includes('CSRF')) {
            csrfToken = null; 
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