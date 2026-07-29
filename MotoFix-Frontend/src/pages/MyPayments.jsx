

import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';

const MyPayments = () => {
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        
        
        const params = new URLSearchParams(location.search);
        const status = params.get('status');
        const message = params.get('message');

        
        if (status && message) {
            if (status === 'success') {
                toast.success(message);
            } else if (status === 'failure') {
                toast.error(message);
            }

            
            
            
            
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]); 

    

    return (
        <div className="p-4 md:p-8">
            <h1 className="text-3xl font-bold text-gray-800 mb-6">My Payments</h1>
            
            {/* Example of where you might display the list of payments */}
            <div className="bg-white shadow rounded-lg p-6">
                <p>Your payment history will be displayed here.</p>
                {/* You would typically have a map function here to list out payment records */}
            </div>
        </div>
    );
};

export default MyPayments;