import axios from "axios";
import { API_HOST } from "../config";


const reviewApi = axios.create({
    baseURL: API_HOST,
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true
});


reviewApi.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});







export const submitReview = (bookingId, reviewData) => {
    
    return reviewApi.post(`/api/reviews/${bookingId}`, reviewData);
};