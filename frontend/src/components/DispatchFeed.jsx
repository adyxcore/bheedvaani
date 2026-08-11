import React, { useEffect, useRef } from 'react';
import { ShieldAlert, Info } from 'lucide-react';

const DispatchFeed = ({ messages }) => {
  const feedEndRef = useRef(null);
  
  // Auto-scroll to bottom
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const formatTime = (ts) => {
    const d = new Date(ts * 1000);
    return d.toISOString().substr(11, 8) + "Z";
  };

  return (
    <div className="dispatch-feed">
      <div className="panel-header mono">Live Dispatch Log</div>
      <div className="feed-messages">
        {messages.map((msg, idx) => {
          const isCritical = msg.text.toLowerCase().includes('critical') || msg.text.toLowerCase().includes('immediate');
          
          return (
            <div key={idx} className={`message ${isCritical ? 'critical' : 'alert'}`}>
              <div className="message-meta mono">
                <span className="time">{formatTime(msg.timestamp)}</span>
                <span>ZONE: {msg.zone}</span>
              </div>
              <div className="message-content">
                {msg.text}
              </div>
            </div>
          );
        })}
        <div ref={feedEndRef} />
      </div>
    </div>
  );
};

export default DispatchFeed;
