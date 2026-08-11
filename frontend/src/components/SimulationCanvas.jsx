import React, { useRef, useEffect } from 'react';

const SimulationCanvas = ({ layout, state }) => {
  const canvasRef = useRef(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Config
    const CELL_SIZE = 8;
    
    // Set canvas dimensions based on layout
    if (layout) {
      canvas.width = layout.width * CELL_SIZE;
      canvas.height = layout.height * CELL_SIZE;
    }
    
    // Initial clear
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, [layout]);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layout || !state) return;
    const ctx = canvas.getContext('2d');
    const CELL_SIZE = 8;
    
    // Apply fade for trail effect instead of clearing
    // Light mode trail is a semi-transparent white
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw obstacles (soft grey)
    ctx.fillStyle = '#e2e8f0'; 
    for (let y = 0; y < layout.height; y++) {
      for (let x = 0; x < layout.width; x++) {
        if (layout.obstacles[y][x] === 1) {
          ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
        }
      }
    }
    
    // Draw agents (Teal streamlines)
    ctx.fillStyle = '#319795';
    ctx.shadowBlur = 4;
    ctx.shadowColor = 'rgba(49, 151, 149, 0.5)';
    
    for (const a of state.agents || []) {
      ctx.beginPath();
      ctx.arc(a.x * CELL_SIZE + CELL_SIZE/2, a.y * CELL_SIZE + CELL_SIZE/2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Draw bottlenecks (Soft Coral)
    ctx.shadowBlur = 15;
    ctx.shadowColor = 'rgba(252, 129, 129, 0.6)';
    
    for (const b of state.bottlenecks || []) {
      const radius = Math.min(b.severity * 3.5, 35) + 5;
      
      // Outer glow pulse
      ctx.fillStyle = 'rgba(252, 129, 129, 0.2)';
      ctx.beginPath();
      ctx.arc(b.x * CELL_SIZE + CELL_SIZE/2, b.y * CELL_SIZE + CELL_SIZE/2, radius * 1.6, 0, Math.PI * 2);
      ctx.fill();
      
      // Inner core
      ctx.fillStyle = 'rgba(252, 129, 129, 0.8)';
      ctx.beginPath();
      ctx.arc(b.x * CELL_SIZE + CELL_SIZE/2, b.y * CELL_SIZE + CELL_SIZE/2, radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Reset shadow for next frame
    ctx.shadowBlur = 0;
    
  }, [state, layout]);
  
  return (
    <div className="canvas-container">
      <canvas ref={canvasRef} style={{ display: 'block' }} />
    </div>
  );
};

export default SimulationCanvas;
