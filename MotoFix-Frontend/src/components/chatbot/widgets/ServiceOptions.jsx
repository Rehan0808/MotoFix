import React from 'react';
import './ServiceOptions.css'; 

const ServiceOptions = (props) => {
    
    const options = (props.services || []).map((service) => ({
        text: service.name, 
        handler: () => props.actionProvider.handleServiceDetail(service.name),
        id: service._id || service.name, 
    }));

    const buttonsMarkup = options.map((option) => (
        <button key={option.id} onClick={option.handler} className="option-button">
            {option.text}
        </button>
    ));

    return <div className="options-container">{buttonsMarkup}</div>;
};

export default ServiceOptions;