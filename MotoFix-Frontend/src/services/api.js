import { toast } from 'react-toastify';
import { API_BASE_USER, API_HOST } from '../config';

const API_BASE_URL_USER = API_BASE_USER;
const API_BASE = API_HOST;

let csrfTokenCache = null;

// This function now ALWAYS returns the raw Response object on success.
export const apiFetchUser = async (endpoint, options = {}) => {
    // 1. Fetch CSRF token for mutating requests
    if (options.method && !['GET', 'HEAD', 'OPTIONS'].includes(options.method.toUpperCase())) {
        if (!csrfTokenCache) {
            try {
                const csrfRes = await fetch(`${API_BASE}/api/auth/csrf-token`, { credentials: 'include' });
                if (csrfRes.ok) {
                    const csrfData = await csrfRes.json();
                    csrfTokenCache = csrfData.csrfToken;
                }
            } catch (err) {
                console.error("Failed to fetch CSRF token", err);
            }
        }
    }

    const headers = {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        ...(csrfTokenCache ? { 'x-csrf-token': csrfTokenCache } : {}),
        ...options.headers
    };

    if (!(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }

    const fetchOptions = {
        ...options,
        headers,
        credentials: 'include'
    };

    const response = await fetch(`${API_BASE_URL_USER}${endpoint}`, fetchOptions);

    if (!response.ok) {
        if (response.status === 403) csrfTokenCache = null; // reset if invalid
        let errorData = {};
        try {
            errorData = await response.json();
        } catch (e) {}
        throw new Error(errorData.message || 'An API error occurred.');
    }

    return response; // ALWAYS return the response object
};