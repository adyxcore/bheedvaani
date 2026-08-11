import React, { useState } from 'react';
import { Play, Square, RefreshCcw, Activity } from 'lucide-react';

const LayoutEditor = ({ onAction, compliance, setCompliance }) => {
  const [activePreset, setActivePreset] = useState('kumbh');
  const [isSimRunning, setIsSimRunning] = useState(false);
  
  const handleLoadPreset = (preset) => {
    setActivePreset(preset);
    onAction('load_preset', { preset });
  };
  
  const handleStart = () => {
    setIsSimRunning(true);
    onAction('start');
  };
  
  const handleStop = () => {
    setIsSimRunning(false);
    onAction('stop');
  };
  
  const handleSpawn = () => {
    onAction('spawn');
  };
  
  const handleComplianceChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setCompliance(val);
    onAction('reroute', { compliance: val });
  };
  
  return (
    <div className="sidebar">
      <div className="panel-header mono">Command Options</div>
      
      <div className="panel-content">
        <div className="control-group">
          <span className="control-label mono">Venue Presets</span>
          <button 
            className={`btn ${activePreset === 'kumbh' ? 'active' : ''}`}
            onClick={() => handleLoadPreset('kumbh')}
          >
            Kumbh Mela 2013 (Approximation)
          </button>
          <button 
            className={`btn ${activePreset === 'stadium' ? 'active' : ''}`}
            onClick={() => handleLoadPreset('stadium')}
          >
            Generic Stadium Layout
          </button>
        </div>
        
        <div className="control-group" style={{ marginTop: '16px' }}>
          <span className="control-label mono">Simulation Control</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn" onClick={handleStart} style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}>
              <Play size={14} /> Start
            </button>
            <button className="btn" onClick={handleStop} style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}>
              <Square size={14} /> Stop
            </button>
          </div>
          <button className="btn" onClick={handleSpawn} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
            <RefreshCcw size={14} /> Trigger Surge
          </button>
        </div>
        
        <div className="control-group" style={{ marginTop: '24px' }}>
          <span className="control-label mono" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Routing Compliance</span>
            <span className="value-display">{compliance}%</span>
          </span>
          <input 
            type="range" 
            min="0" max="100" 
            value={compliance} 
            onChange={handleComplianceChange} 
            className="range-slider"
          />
          <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', marginTop: '4px' }}>
            Adjust % of crowd that obeys AI reroute suggestions.
          </div>
        </div>
        
        {activePreset === 'kumbh' && (
          <div className="validation-note">
            <span className="mono" style={{ display: 'block', marginBottom: '8px' }}>
              <Activity size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '4px' }} />
              Validation Scenario
            </span>
            This layout approximates the Allahabad railway station footbridge during the 2013 Kumbh Mela. It tests the engine's ability to independently flag the bottleneck zone and timing of the real incident. This is an approximation, not an exact replica.
          </div>
        )}
      </div>
    </div>
  );
};

export default LayoutEditor;
