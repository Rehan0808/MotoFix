




















    
































import React, { useState } from 'react';
import './Chatbot.css';
import axios from 'axios';
import DOMPurify from 'dompurify';

const Chatbot = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [history, setHistory] = useState([]);

    const toggleChat = () => setIsOpen(!isOpen);

    const handleSend = async () => {
        if (input.trim() === '') return;

        const userMessage = { text: input, sender: 'user' };
        setMessages([...messages, userMessage]);
        setInput('');

        try {
            const res = await axios.post('http://localhost:5000/api/gemini/chat', {
                message: input,
                history: history,
            });

            const botMessage = { text: res.data.response, sender: 'bot' };
            setMessages(prevMessages => [...prevMessages, botMessage]);

            
            setHistory(prevHistory => [
                ...prevHistory,
                { role: "user", parts: [{ text: input }] },
                { role: "model", parts: [{ text: res.data.response }] }
            ]);

        } catch (error) {
            console.error('Error sending message:', error);
            const errorMessage = { text: 'Sorry, something went wrong.', sender: 'bot' };
            setMessages(prevMessages => [...prevMessages, errorMessage]);
        }
    };

    return (
        <div className="chatbot-container">
            {isOpen && (
                <div className="chat-window">
                    <div className="chat-header">
                        <h2>MotoFix Assistant</h2>
                        <button onClick={toggleChat}>&times;</button>
                    </div>
                    <div className="chat-body">
                        {messages.map((msg, index) => (
                            <div key={index} className={`chat-message ${msg.sender}`}>
                                <p className="text-sm whitespace-pre-wrap" 
                                   dangerouslySetInnerHTML={{ 
                                       __html: DOMPurify.sanitize(msg.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')) 
                                   }}>
                                </p>
                            </div>
                        ))}
                    </div>
                    <div className="chat-footer">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="Type a message..."
                        />
                        <button onClick={handleSend}>Send</button>
                    </div>
                </div>
            )}
            <button className="chat-toggle-button" onClick={toggleChat}>
                💬
            </button>
        </div>
    );
};

export default Chatbot;