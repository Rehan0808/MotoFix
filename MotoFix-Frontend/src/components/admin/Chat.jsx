

import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import './Chat.css'; 


const socket = io.connect("http://192.168.1.100:5050"); 

function Chat() {
  const [currentMessage, setCurrentMessage] = useState("");
  const [messageList, setMessageList] = useState([]);
  
  
  
  const room = "general_support_room";
  const chatBodyRef = useRef(null);

  useEffect(() => {
    
    socket.emit("join_room", room);

    
    const messageListener = (data) => {
      setMessageList((list) => [...list, data]);
    };
    socket.on("receive_message", messageListener);

    
    return () => socket.off("receive_message", messageListener);
  }, []);

  useEffect(() => {
    
    chatBodyRef.current?.scrollTo(0, chatBodyRef.current.scrollHeight);
  }, [messageList]);

  const sendMessage = async () => {
    if (currentMessage.trim() !== "") {
      const messageData = {
        room: room,
        author: "Admin", 
        message: currentMessage,
      };

      await socket.emit("send_message", messageData);
      
      setMessageList((list) => [...list, messageData]); 
      setCurrentMessage("");
    }
  };

  return (
    <div className="chat-window">
      <div className="chat-header">
        <p>Live Chat Support</p>
      </div>
      <div className="chat-body" ref={chatBodyRef}>
        {messageList.map((msg, index) => (
          <div
            key={index}
            className="message"
            id={msg.author === "Admin" ? "you" : "other"}
          >
            <div className="message-content">
              <p>{msg.message}</p>
            </div>
            <div className="message-meta">
              <p id="author">{msg.author}</p>
              <p id="time">{new Date(msg.timestamp || Date.now()).toLocaleTimeString()}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="chat-footer">
        <input
          type="text"
          value={currentMessage}
          placeholder="Type a message..."
          onChange={(e) => setCurrentMessage(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && sendMessage()}
        />
        <button onClick={sendMessage}>&#9658;</button>
      </div>
    </div>
  );
}

export default Chat;