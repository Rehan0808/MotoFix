import { useState } from "react";
import { registerUserService } from "../services/authServices";
import { toast } from "react-toastify";

export const useRegisterUser = () => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [data, setData] = useState(null);

    const register = async (formData) => {
        
        
        setLoading(true);
        setError(null);
        setData(null);
        try {
            const response = await registerUserService(formData);
            setData(response);
            toast.success("Registration successful!");
            return response; 
        } catch (err) {
            const errorMessage = err.message || "Registration Failed";
            setError(errorMessage);
            toast.error(errorMessage);
            return null; 
        } finally {
            setLoading(false);
        }
    };
    return {
        register,
        loading,
        error,
        data
    };
}