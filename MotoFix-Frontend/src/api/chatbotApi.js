import axios from "axios";
import { API_HOST } from "../config";

// This new Axios instance is specifically for the chatbot.
// Its baseURL points to the root of your API, which is what the chatbot routes need.
const API_URL = `${API_HOST}/api`;

const chatbotApi = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true
});

// It also uses the same logic to add the authentication token if the user is logged in.
chatbotApi.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});

export default chatbotApi;
