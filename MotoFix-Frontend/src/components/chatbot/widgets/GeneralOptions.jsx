

import React from 'react';

const GeneralOptions = (props) => {
    
    const { options } = props;

    return (
        <div className="options-container">
            {options.map((option) => (
                <button
                    key={option.id}
                    onClick={option.handler}
                    className="option-button"
                >
                    {option.text}
                </button>
            ))}
        </div>
    );
};

export default GeneralOptions;