import React, { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const WS  = API.replace(/^http/, 'ws') + '/ws';



// ─── Tiny helpers ────────────────────────────────
const fmt = (ts) => new Date(ts * 1000).toTimeString().slice(0, 8);
const post = (path) => fetch(API + path, { method: 'POST' });

// ─── Sub-components ──────────────────────────────

function Pill({ active, danger, children }) {
  return (
    <div className={`pill ${active ? (danger ? 'pill-danger' : 'pill-active') : ''}`}>
      <span className="pill-dot" />
      {children}
    </div>
  );
}

function StatCard({ label, value, alert }) {
  return (
    <div className={`stat-card ${alert ? 'stat-alert' : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  );
}

function DispatchEntry({ msg }) {
  const isEsc  = msg.type === 'escalation';
  const isPred = msg.type === 'predicted';
  return (
    <div className={`dispatch-entry ${
      isEsc  ? 'dispatch-escalation' :
      isPred ? 'dispatch-predicted'  :
      msg.level > 0 ? 'dispatch-warning' : 'dispatch-normal'
    }`}>
      <div className="dispatch-header">
        <span className="dispatch-time">{fmt(msg.timestamp)}</span>
        <span className="dispatch-zone">{msg.zone}</span>
        {isEsc  && <span className="dispatch-badge badge-esc">ESCALATED</span>}
        {isPred && (
          <span className="dispatch-badge badge-pred">
            PREDICTED · {msg.ticks_until != null ? `~${Math.round(msg.ticks_until)}t` : ''} · {msg.confidence}
          </span>
        )}
      </div>
      <div className="dispatch-text">{msg.text}</div>
    </div>
  );
}

// ─── Canvas Renderer (shared) ────────────────────
function SimCanvas({ layout, state, CELL = 7, editorMode, onCellClick }) {
  const ref = useRef(null);

  const draw = useCallback(() => {
    const canvas = ref.current;
    if (!canvas || !layout) return;
    const ctx = canvas.getContext('2d');
    const W = layout.width * CELL;
    const H = layout.height * CELL;
    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = '#f0f4f8';
    ctx.fillRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = 'rgba(160,174,192,0.25)';
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= layout.width; x++) {
      ctx.beginPath(); ctx.moveTo(x*CELL,0); ctx.lineTo(x*CELL,H); ctx.stroke();
    }
    for (let y = 0; y <= layout.height; y++) {
      ctx.beginPath(); ctx.moveTo(0,y*CELL); ctx.lineTo(W,y*CELL); ctx.stroke();
    }

    // Obstacles
    for (let y = 0; y < layout.height; y++) {
      for (let x = 0; x < layout.width; x++) {
        if (layout.obstacles[y][x] === 1) {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x*CELL, y*CELL, CELL, CELL);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(x*CELL, y*CELL, CELL, 1);
          ctx.fillRect(x*CELL, y*CELL, 1, CELL);
        }
      }
    }

    // Gates
    for (const [, gate] of Object.entries(layout.gates || {})) {
      const isEntry = gate.type === 'entry';
      const isConcession = gate.type === 'concession';
      ctx.fillStyle = isConcession ? '#805ad5' : (isEntry ? '#22543d' : '#2a4365');
      for (const [gx, gy] of gate.cells) {
        ctx.fillRect(gx*CELL, gy*CELL, CELL, CELL);
      }
      
      // Draw text label near the gate
      if (gate.cells.length > 0) {
        const avgX = gate.cells.reduce((sum, c) => sum + c[0], 0) / gate.cells.length;
        const avgY = gate.cells.reduce((sum, c) => sum + c[1], 0) / gate.cells.length;
        
        ctx.font = "bold 10px monospace";
        const label = gate.type === 'exit' ? 'DESTINATION' : gate.type.toUpperCase();
        const textWidth = ctx.measureText(label).width;
        
        // Background for legibility
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.fillRect(avgX*CELL - textWidth/2 - 4, avgY*CELL - 18, textWidth + 8, 16);
        
        // Text
        ctx.fillStyle = isConcession ? '#805ad5' : (isEntry ? '#22543d' : '#2a4365');
        ctx.fillText(label, avgX*CELL - textWidth/2, avgY*CELL - 6);
      }
    }

    if (!state) return;

    // ── Predicted bottleneck zones (amber pulsing outline) ──────────────────
    // Use Date.now() for a smooth sine-wave pulse that works with 10fps redraws
    const pulse = 0.45 + 0.45 * Math.sin(Date.now() / 380);
    for (const p of state.predicted_bottlenecks || []) {
      // Don't draw prediction ring if a confirmed bottleneck is already on this spot
      const hasConfirmed = (state.bottlenecks || []).some(
        b => Math.abs(b.x - p.x) < 3 && Math.abs(b.y - p.y) < 3
      );
      if (hasConfirmed) continue;

      const cx = p.x*CELL + CELL/2, cy = p.y*CELL + CELL/2;
      // Urgency: closer to critical = bigger, more opaque ring
      const urgencyFactor = Math.max(0, 1 - p.ticks_until / 50);
      const r = 14 + urgencyFactor * 22;

      // Soft amber fill
      const fillGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r + 8);
      fillGrad.addColorStop(0, `rgba(214,158,46,${0.12 * pulse})`);
      fillGrad.addColorStop(1, 'rgba(214,158,46,0)');
      ctx.fillStyle = fillGrad;
      ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, Math.PI*2); ctx.fill();

      // Dashed amber ring — pulses in opacity
      ctx.save();
      ctx.strokeStyle = `rgba(214,158,46,${0.55 + 0.45 * pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.stroke();
      ctx.restore();

      // Confidence dot in centre
      const dotColor = p.confidence === 'high'
        ? 'rgba(214,158,46,0.9)'
        : p.confidence === 'medium'
        ? 'rgba(214,158,46,0.6)'
        : 'rgba(214,158,46,0.35)';
      ctx.fillStyle = dotColor;
      ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI*2); ctx.fill();
    }

    // Bottleneck heat zones
    for (const b of state.bottlenecks || []) {
      const cx = b.x*CELL + CELL/2, cy = b.y*CELL + CELL/2;
      const r = Math.min(b.severity * 6, 70) + 12;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, 'rgba(229,62,62,0.45)');
      grad.addColorStop(0.6, 'rgba(229,62,62,0.15)');
      grad.addColorStop(1, 'rgba(229,62,62,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.fill();
    }

    // Agents
    ctx.shadowBlur = 5;
    ctx.shadowColor = 'rgba(49,151,149,0.7)';
    ctx.fillStyle = '#2c7a7b';
    for (const a of state.agents || []) {
      ctx.beginPath();
      ctx.arc(a.x*CELL + CELL/2, a.y*CELL + CELL/2, 2.5, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Bottleneck cores
    for (const b of state.bottlenecks || []) {
      const cx = b.x*CELL + CELL/2, cy = b.y*CELL + CELL/2;
      ctx.shadowBlur = 10; ctx.shadowColor = 'rgba(229,62,62,0.8)';
      ctx.fillStyle = 'rgba(229,62,62,0.9)';
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI*2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Suggested Reroute Paths (Visual Line)
    const drawRoute = (b, color) => {
      if (b.suggested_route) {
        const sx = b.x * CELL + CELL / 2;
        const sy = b.y * CELL + CELL / 2;
        const ex = b.suggested_route.x * CELL + CELL / 2;
        const ey = b.suggested_route.y * CELL + CELL / 2;
        
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        // Animated dashes based on time
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -(Date.now() / 40) % 16;
        ctx.stroke();
        
        // Arrow head
        const angle = Math.atan2(ey - sy, ex - sx);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 10 * Math.cos(angle - Math.PI / 6), ey - 10 * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(ex - 10 * Math.cos(angle + Math.PI / 6), ey - 10 * Math.sin(angle + Math.PI / 6));
        ctx.fillStyle = color;
        ctx.fill();
        
        // Label at the tip of the arrow
        ctx.font = "bold 9px monospace";
        let label = "ALTERNATE ROUTE";
        if (b.suggested_route.label) {
          label = `REDIRECT: ${b.suggested_route.label} (${b.suggested_route.density_pct}% full)`;
        }
        const textWidth = ctx.measureText(label).width;
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.fillRect(ex - textWidth/2 - 4, ey + 12, textWidth + 8, 14);
        ctx.fillStyle = color;
        ctx.fillText(label, ex - textWidth/2, ey + 22);
        
        ctx.restore();
      }
    };

    // Only draw the reroute path for CONFIRMED bottlenecks to avoid visual clutter
    for (const b of state.bottlenecks || []) drawRoute(b, 'rgba(229,62,62,0.9)');

    // Text Labels for Bottlenecks
    const drawTextLabel = (cx, cy, label, color) => {
      ctx.font = "bold 9px monospace";
      const textWidth = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.fillRect(cx - textWidth/2 - 4, cy - 24, textWidth + 8, 14);
      ctx.fillStyle = color;
      ctx.fillText(label, cx - textWidth/2, cy - 14);
    };

    for (const p of state.predicted_bottlenecks || []) {
      const hasConfirmed = (state.bottlenecks || []).some(
        b => Math.abs(b.x - p.x) < 3 && Math.abs(b.y - p.y) < 3
      );
      if (hasConfirmed) continue;
      drawTextLabel(p.x * CELL + CELL/2, p.y * CELL + CELL/2, 'PREDICTED RISK', '#d69e2e');
    }

    for (const b of state.bottlenecks || []) {
      drawTextLabel(b.x * CELL + CELL/2, b.y * CELL + CELL/2, 'CRITICAL BOTTLENECK', '#e53e3e');
    }

  }, [layout, state, CELL]);

  useEffect(() => { draw(); }, [draw]);

  const handleClick = (e) => {
    if (!editorMode || !onCellClick) return;
    const rect = ref.current.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / CELL);
    const y = Math.floor((e.clientY - rect.top) / CELL);
    onCellClick(x, y);
  };

  return (
    <canvas
      ref={ref}
      onClick={handleClick}
      style={{ display: 'block', cursor: editorMode ? 'crosshair' : 'default', borderRadius: 8 }}
    />
  );
}

// ─── Main App ────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState('dashboard'); // dashboard | comparison | validation | editor
  const [layout, setLayout] = useState(null);
  const [simState, setSimState] = useState(null);
  const [compState, setCompState] = useState(null); // comparison engine B state
  const [messages, setMessages] = useState([]);
  const [compliance, setCompliance] = useState(65);
  const [isRunning, setIsRunning] = useState(false);
  const [activePreset, setActivePreset] = useState('kumbh');
  const [crowdSize, setCrowdSize] = useState(300);
  const [arrivalCurve, setArrivalCurve] = useState('surge');
  const [editorTool, setEditorTool] = useState('obstacle'); // obstacle | entry | exit | eraser
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);
  const messagesEnd = useRef(null);
  const clockRef = useRef(null);
  const [clockStr, setClockStr] = useState('');

  // Live clock
  useEffect(() => {
    const id = setInterval(() => setClockStr(new Date().toTimeString().slice(0, 8)), 1000);
    return () => clearInterval(id);
  }, []);

  // Fetch layout
  const fetchLayout = useCallback(async (preset) => {
    const res = await fetch(`${API}/api/layout/${preset}`);
    const data = await res.json();
    setLayout(data);
    setSimState(null);
    setCompState(null);
  }, []);

  // WebSocket
  useEffect(() => {
    const ws = new WebSocket(WS);
    wsRef.current = ws;
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      setSimState(data);
      if (data.comparison) setCompState(data.comparison);
      if (data.dispatch) {
        setMessages(prev => {
          if (prev.length && prev[prev.length-1].timestamp === data.dispatch.timestamp) return prev;
          return [...prev.slice(-99), data.dispatch];
        });
      }
    };
    return () => ws.close();
  }, []);

  useEffect(() => { fetchLayout('kumbh'); }, [fetchLayout]);
  useEffect(() => { messagesEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  // Controls
  const handlePreset = (p) => {
    setActivePreset(p);
    fetchLayout(p);
    setMessages([]);
    setIsRunning(false);
    post('/api/simulation/stop');
  };

  const handleStart = async () => {
    if (arrivalCurve !== 'manual') {
      await fetch(`${API}/api/simulation/schedule?crowd_size=${crowdSize}&curve=${arrivalCurve}`, { method: 'POST' });
    }
    await post('/api/simulation/start');
    setIsRunning(true);
  };

  const handleStop = () => { setIsRunning(false); post('/api/simulation/stop'); };
  const handleReset = () => {
    setIsRunning(false);
    setSimState(null);
    setCompState(null);
    post('/api/simulation/reset');
  };
  const handleSurge = () => {
    if (arrivalCurve === 'manual') {
      fetch(`${API}/api/simulation/spawn?count=${Math.floor(crowdSize / 5)}`, { method: 'POST' });
    }
  };

  const handleCompliance = (v) => {
    setCompliance(v);
    fetch(`${API}/api/simulation/reroute?compliance=${v}`, { method: 'POST' });
  };

  const handleComparisonStart = async () => {
    await fetch(`${API}/api/comparison/start?crowd_size=${crowdSize}&curve=${arrivalCurve}`, { method: 'POST' });
    setIsRunning(true);
    setSimState(null);
    setCompState(null);
    setMessages([]);
  };

  const handleEditorCell = async (x, y) => {
    if (editorTool === 'obstacle') {
      const isObstacle = layout?.obstacles[y]?.[x] === 1;
      await fetch(`${API}/api/grid/obstacle?x=${x}&y=${y}&action=${isObstacle ? 'remove' : 'add'}`, { method: 'POST' });
      fetchLayout(activePreset + '_custom').catch(() => fetchLayout(activePreset));
    } else if (editorTool === 'entry') {
      await fetch(`${API}/api/grid/gate?x=${x}&y=${y}&gate_id=entry_custom&gate_type=entry`, { method: 'POST' });
      fetchLayout(activePreset);
    } else if (editorTool === 'exit') {
      await fetch(`${API}/api/grid/gate?x=${x}&y=${y}&gate_id=exit_custom&gate_type=exit`, { method: 'POST' });
      fetchLayout(activePreset);
    } else if (editorTool === 'concession') {
      await fetch(`${API}/api/grid/gate?x=${x}&y=${y}&gate_id=concession_custom&gate_type=concession`, { method: 'POST' });
      fetchLayout(activePreset);
    } else if (editorTool === 'eraser') {
      await fetch(`${API}/api/grid/erase?x=${x}&y=${y}`, { method: 'POST' });
      fetchLayout(activePreset + '_custom').catch(() => fetchLayout(activePreset));
    }
  };

  // Derived
  const agentCount      = simState?.agents?.length ?? 0;
  const bottleneckCount = simState?.bottlenecks?.length ?? 0;
  const predCount       = simState?.predicted_bottlenecks?.length ?? 0;
  const maxSev    = simState?.bottlenecks?.length ? Math.max(...simState.bottlenecks.map(b=>b.severity)) : 0;
  const riskLevel = maxSev > 4 ? 'HIGH' : maxSev > 1.5 ? 'MED' : 'LOW';
  const riskColor = maxSev > 4 ? '#e53e3e' : maxSev > 1.5 ? '#d69e2e' : '#38a169';
  const queued    = simState?.queued_arrivals ?? 0;

  const compAgentCount = compState?.agents?.length ?? 0;
  const compBottlenecks = compState?.bottlenecks?.length ?? 0;

  return (
    <div className="app">

      {/* ── TOPBAR ── */}
      <header className="topbar">
        <div className="brand">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="14" stroke="#319795" strokeWidth="2.5" />
            <circle cx="16" cy="16" r="7" fill="#319795" opacity="0.2" />
            <circle cx="16" cy="16" r="3" fill="#319795" />
            <circle cx="16" cy="8"  r="2" fill="#319795" opacity="0.5" />
            <circle cx="24" cy="20" r="2" fill="#319795" opacity="0.5" />
            <circle cx="8"  cy="20" r="2" fill="#319795" opacity="0.5" />
          </svg>
          <div>
            <h1>BheedVaani</h1>
            <span className="deva">बीड़वाणी — Crowd Flow Safety System</span>
          </div>
        </div>

        <nav className="tabs">
          {[
            { id: 'dashboard',  label: 'Dashboard' },
            { id: 'comparison', label: 'Comparison' },
            { id: 'validation', label: 'Validation' },
            { id: 'editor',     label: 'Layout Editor' },
          ].map(t => (
            <button key={t.id} className={`tab ${tab === t.id ? 'tab-active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>

        <div className="topbar-right">
          <Pill active={wsConnected}>WS {wsConnected ? 'LIVE' : 'OFFLINE'}</Pill>
          <Pill active={isRunning}>SIM {isRunning ? 'RUNNING' : 'IDLE'}</Pill>
          <Pill active={bottleneckCount > 0} danger>
            {bottleneckCount > 0 ? `${bottleneckCount} BOTTLENECK${bottleneckCount > 1 ? 'S' : ''}` : 'CLEAR'}
          </Pill>
          <span className="clock">{clockStr}</span>
          <span className="risk-chip" style={{ color: riskColor, borderColor: riskColor, background: riskColor + '18' }}>
            {riskLevel} RISK
          </span>
        </div>
      </header>

      {/* ── DASHBOARD TAB ── */}
      {tab === 'dashboard' && (
        <main className="body">
          <aside className="panel left-panel">

            <section className="section">
              <div className="section-title">Venue Preset</div>
              <div className="vstack gap8">
                <button className={`preset-btn ${activePreset==='kumbh'?'active':''}`} onClick={() => handlePreset('kumbh')}>
                  <span>🕍</span>
                  <div><div className="pbname">Kumbh Mela 2013</div><div className="pbsub">Allahabad Station — Approx.</div></div>
                </button>
                <button className={`preset-btn ${activePreset==='stadium'?'active':''}`} onClick={() => handlePreset('stadium')}>
                  <span>🏟</span>
                  <div><div className="pbname">Generic Stadium</div><div className="pbsub">Festival / Concert Layout</div></div>
                </button>
              </div>
            </section>

            <section className="section">
              <div className="section-title">Crowd Setup</div>
              <label className="field-label">Expected Crowd Size
                <div className="field-row">
                  <input
                    type="number" min="50" max="5000" step="50"
                    value={crowdSize}
                    onChange={e => setCrowdSize(Number(e.target.value))}
                    className="num-input"
                  />
                  <span className="field-unit">people</span>
                </div>
              </label>
              <label className="field-label">Arrival Curve
                <div className="curve-btns">
                  {['slow','steady','surge','waves','manual'].map(c => (
                    <button key={c} className={`curve-btn ${arrivalCurve===c?'active':''}`} onClick={() => setArrivalCurve(c)}>
                      {c}
                    </button>
                  ))}
                </div>
                <div className="hint">
                  {arrivalCurve==='slow'   && 'Agents trickle in over ~300 ticks'}
                  {arrivalCurve==='steady' && 'Agents arrive at a constant rate over ~150 ticks'}
                  {arrivalCurve==='surge'  && 'Massive burst over ~50 ticks — highest bottleneck risk'}
                  {arrivalCurve==='waves'  && 'Multiple timed pulses — models event schedule batches'}
                  {arrivalCurve==='manual' && 'Use "Trigger Wave" to manually spawn batches'}
                </div>
              </label>
            </section>

            <section className="section">
              <div className="section-title">Simulation Control</div>
              <div className="hstack gap8">
                <button className={`ctrl-btn ${isRunning ? 'ctrl-stop' : 'ctrl-start'}`}
                  onClick={isRunning ? handleStop : handleStart}>
                  {isRunning ? '⏹ Stop' : '▶ Start'}
                </button>
                <button className="ctrl-btn ctrl-reset" onClick={handleReset}>↺ Reset</button>
              </div>
              {arrivalCurve === 'manual' && (
                <button className="ctrl-btn ctrl-surge" onClick={handleSurge}>
                  ★ Trigger Wave ({Math.floor(crowdSize/5)} agents)
                </button>
              )}
            </section>

            <section className="section">
              <div className="section-title">
                Routing Compliance
                <span className="compliance-val">{compliance}%</span>
              </div>
              <input type="range" min="0" max="100" value={compliance}
                onChange={e => handleCompliance(Number(e.target.value))}
                className="slider" />
              <div className="slider-ends">
                <span>Non-compliant</span><span>Fully compliant</span>
              </div>
              <div className="hint">
                {compliance < 30 ? '⚠ Low compliance: most agents ignore reroute. Escalation likely.' :
                 compliance < 70 ? 'Mixed compliance: partial relief at bottlenecks.' :
                                   '✓ High compliance: AI rerouting is effective.'}
              </div>
            </section>

            <div className="stats-grid">
              <StatCard label="Agents" value={agentCount} />
              <StatCard label="Bottlenecks" value={bottleneckCount} alert={bottleneckCount > 0} />
              <StatCard label="Predictions" value={predCount} alert={predCount > 0} warn={predCount > 0 && bottleneckCount === 0} />
              <StatCard label="In Queue" value={queued} />
              <StatCard label="Tick" value={simState?.tick ?? 0} />
            </div>

            {activePreset === 'kumbh' && (
              <div className="val-note">
                <b>Validation Scenario</b><br />
                Layout approximates the Allahabad railway station footbridge during the 2013 Kumbh Mela. The simulation flags the same narrow bottleneck zone identified in post-incident analysis.
                <br /><em>Approximation only — not an exact data replica.</em>
              </div>
            )}
          </aside>

          <div className="viewport-col">
            <div className="viewport-header">
              <span className="mono">LIVE SIMULATION</span>
              <div className="legend">
                <span><span className="ldot" style={{background:'#2c7a7b'}} />Agent</span>
                <span><span className="ldot" style={{background:'#22543d'}} />Entry</span>
                <span><span className="ldot" style={{background:'#2a4365'}} />Exit</span>
                <span><span className="ldot" style={{background:'#d69e2e', border:'2px dashed #d69e2e', borderRadius:'50%'}} />Predicted</span>
                <span><span className="ldot" style={{background:'#e53e3e'}} />Bottleneck</span>
              </div>
            </div>
            <div className="viewport">
              {!simState && (
                <div className="empty">
                  <div style={{fontSize:'3rem', opacity:0.25}}>⬡</div>
                  <div>Select a preset, configure crowd size and arrival curve, then press Start.</div>
                </div>
              )}
              <SimCanvas layout={layout} state={simState} />
            </div>
          </div>

          <aside className="panel right-panel">
            <div className="feed-title">
              Live Dispatch Log
              <span className="badge">{messages.length}</span>
            </div>
            <div className="feed">
              {messages.length === 0 && (
                <div className="feed-empty">Dispatch feed is idle. Messages appear when bottlenecks are detected.</div>
              )}
              {messages.map((m, i) => <DispatchEntry key={i} msg={m} />)}
              <div ref={messagesEnd} />
            </div>
          </aside>
        </main>
      )}

      {/* ── COMPARISON TAB ── */}
      {tab === 'comparison' && (
        <main className="body">
          <aside className="panel left-panel">
            <section className="section">
              <div className="section-title">Comparison Mode</div>
              <div className="hint" style={{marginBottom:12}}>
                Runs two simultaneous simulations with identical layouts and crowd sizes.
                <br/><b>Left:</b> 100% compliance (ideal AI rerouting)
                <br/><b>Right:</b> 30% compliance (realistic)
              </div>
              <label className="field-label">Crowd Size
                <div className="field-row">
                  <input type="number" min="50" max="2000" step="50"
                    value={crowdSize} onChange={e => setCrowdSize(Number(e.target.value))}
                    className="num-input" />
                  <span className="field-unit">people</span>
                </div>
              </label>
              <label className="field-label">Arrival Curve
                <div className="curve-btns">
                  {['slow','steady','surge','waves'].map(c => (
                    <button key={c} className={`curve-btn ${arrivalCurve===c?'active':''}`} onClick={() => setArrivalCurve(c)}>{c}</button>
                  ))}
                </div>
              </label>
              <div className="hstack gap8" style={{marginTop:8}}>
                <button className="ctrl-btn ctrl-start" onClick={handleComparisonStart}>▶ Run Comparison</button>
                <button className="ctrl-btn ctrl-stop" onClick={() => { post('/api/comparison/stop'); setIsRunning(false); }}>⏹ Stop</button>
              </div>
            </section>

            <div className="stats-grid">
              <StatCard label="Ideal Agents" value={agentCount} />
              <StatCard label="Ideal Bottlenecks" value={bottleneckCount} alert={bottleneckCount>0} />
              <StatCard label="Real Agents" value={compAgentCount} />
              <StatCard label="Real Bottlenecks" value={compBottlenecks} alert={compBottlenecks>0} />
            </div>
          </aside>

          <div className="comparison-cols">
            <div className="comp-col">
              <div className="comp-label ideal">IDEAL — 100% Compliance</div>
              <div className="comp-canvas-wrap">
                <SimCanvas layout={layout} state={simState} CELL={5} />
              </div>
              <div className="comp-stat">
                {bottleneckCount > 0
                  ? `${bottleneckCount} bottleneck(s) detected`
                  : 'Flow nominal'}
              </div>
            </div>
            <div className="comp-col">
              <div className="comp-label realistic">REALISTIC — 30% Compliance</div>
              <div className="comp-canvas-wrap">
                <SimCanvas layout={layout} state={compState} CELL={5} />
              </div>
              <div className="comp-stat">
                {compBottlenecks > 0
                  ? `${compBottlenecks} bottleneck(s) detected`
                  : 'No data yet'}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ── VALIDATION TAB ── */}
      {tab === 'validation' && (
        <main className="body">
          <aside className="panel left-panel">
            <section className="section">
              <div className="section-title">Kumbh Mela 2013 Validation</div>
              <div className="hint">
                The 2013 Kumbh Mela stampede at Allahabad railway station (Feb 10, 2013) resulted in at least 36 deaths.
                Key factors: ~150,000 pilgrims, a last-minute platform change that sent opposing crowds onto a narrow
                foot overbridge simultaneously, followed by a police lathi charge that triggered panic and crush.
              </div>
              <div className="citation">
                Source: Wikipedia, The Guardian, Hinduism Today (cited for educational context).
                This simulation is an <b>approximation</b>, not a replica of real spatial data.
              </div>
              <div className="hstack gap8" style={{marginTop:12}}>
                <button className="ctrl-btn ctrl-start" onClick={async () => {
                  await fetchLayout('kumbh');
                  await fetch(`${API}/api/simulation/schedule?crowd_size=400&curve=surge`, { method: 'POST' });
                  await post('/api/simulation/start');
                  setIsRunning(true);
                  setTab('validation');
                }}>▶ Run Scenario</button>
                <button className="ctrl-btn ctrl-reset" onClick={handleReset}>↺ Reset</button>
              </div>
            </section>

            <section className="section">
              <div className="section-title">What to Watch</div>
              <ol className="val-steps">
                <li>Agents spawn at the top platform (entry gates).</li>
                <li>They funnel toward platform exits through the narrow footbridge zone (x≈40–45).</li>
                <li>Density builds rapidly at the bridge — a red zone appears.</li>
                <li>The system flags this automatically within ticks 30–80 — consistent with the bottleneck described in post-incident reports.</li>
                <li>A dispatch message is generated recommending rerouting to alternative exits.</li>
              </ol>
            </section>

            <div className="stats-grid">
              <StatCard label="Agents" value={agentCount} />
              <StatCard label="Bottlenecks" value={bottleneckCount} alert={bottleneckCount > 0} />
              <StatCard label="Max Severity" value={maxSev.toFixed(1)} alert={maxSev > 3} />
              <StatCard label="Tick" value={simState?.tick ?? 0} />
            </div>
          </aside>

          <div className="viewport-col">
            <div className="viewport-header">
              <span className="mono">VALIDATION: KUMBH MELA 2013 — APPROXIMATION ONLY</span>
            </div>
            <div className="viewport">
              {!simState && (
                <div className="empty">
                  <div style={{fontSize:'3rem',opacity:0.25}}>🕍</div>
                  <div>Press "Run Scenario" to start the Kumbh Mela validation scenario.</div>
                </div>
              )}
              <SimCanvas layout={layout} state={simState} />
            </div>
          </div>

          <aside className="panel right-panel">
            <div className="feed-title">
              Validation Dispatch Log
              <span className="badge">{messages.length}</span>
            </div>
            <div className="feed">
              {messages.length === 0 && <div className="feed-empty">Run the scenario to see dispatch events.</div>}
              {messages.map((m, i) => <DispatchEntry key={i} msg={m} />)}
              <div ref={messagesEnd} />
            </div>
          </aside>
        </main>
      )}

      {/* ── EDITOR TAB ── */}
      {tab === 'editor' && (
        <main className="body">
          <aside className="panel left-panel">
            <section className="section">
              <div className="section-title">Layout Editor</div>
              <div className="hint">Click cells on the canvas to place or remove elements.</div>
            </section>

            <section className="section">
              <div className="section-title">Active Tool</div>
              <div className="vstack gap8">
                {[
                  { id:'obstacle', label:'■ Place Obstacle', sub:'Blocks agent movement' },
                  { id:'eraser',   label:'✕ Eraser',         sub:'Remove obstacle/gate' },
                  { id:'entry',    label:'▲ Entry Gate',      sub:'Agents spawn here' },
                  { id:'exit',     label:'▼ Exit Gate',       sub:'Agents path toward this' },
                  { id:'concession', label:'★ Concession',    sub:'Food/merch point' },
                ].map(t => (
                  <button key={t.id}
                    className={`tool-btn ${editorTool===t.id?'active':''}`}
                    onClick={() => setEditorTool(t.id)}>
                    <div className="tbname">{t.label}</div>
                    <div className="tbsub">{t.sub}</div>
                  </button>
                ))}
              </div>
            </section>

            <section className="section">
              <div className="section-title">Base Preset</div>
              <div className="vstack gap8">
                <button className={`preset-btn ${activePreset==='kumbh'?'active':''}`} onClick={() => { setActivePreset('kumbh'); fetchLayout('kumbh'); }}>
                  <span>🕍</span><div><div className="pbname">Kumbh Mela</div></div>
                </button>
                <button className={`preset-btn ${activePreset==='stadium'?'active':''}`} onClick={() => { setActivePreset('stadium'); fetchLayout('stadium'); }}>
                  <span>🏟</span><div><div className="pbname">Stadium</div></div>
                </button>
              </div>
            </section>

            <div className="hint" style={{marginTop:8}}>
              After editing, switch to the Dashboard tab and run the simulation on your custom layout.
            </div>
          </aside>

          <div className="viewport-col">
            <div className="viewport-header">
              <span className="mono">GRID EDITOR — Tool: {editorTool.toUpperCase()}</span>
              <div className="legend">
                <span><span className="ldot" style={{background:'#94a3b8'}}/>Obstacle</span>
                <span><span className="ldot" style={{background:'#22543d'}}/>Entry</span>
                <span><span className="ldot" style={{background:'#2a4365'}}/>Exit</span>
                <span><span className="ldot" style={{background:'#805ad5'}}/>Concession</span>
              </div>
            </div>
            <div className="viewport">
              <SimCanvas
                layout={layout}
                state={null}
                editorMode
                onCellClick={handleEditorCell}
              />
            </div>
          </div>

          <aside className="panel right-panel" style={{padding:24, gap:16, display:'flex', flexDirection:'column'}}>
            <div className="section-title">Editor Help</div>
            <div className="hint" style={{lineHeight:1.8}}>
              <b>■ Obstacle:</b> Click any empty cell to place a wall. Click again to remove.<br/>
              <b>▲ Entry Gate:</b> Click an empty cell to add an entry spawn point.<br/>
              <b>▼ Exit Gate:</b> Click an empty cell to add an exit target.<br/>
              <b>✕ Eraser:</b> Click any obstacle or gate cell to remove it.<br/>
              <br/>
              Changes take effect immediately and distance fields are recomputed automatically.
            </div>
            <div className="section-title" style={{marginTop:8}}>Current Layout</div>
            {layout && (
              <div className="hint">
                Grid: {layout.width}×{layout.height}<br/>
                Gates: {Object.keys(layout.gates||{}).length}
              </div>
            )}
          </aside>
        </main>
      )}
    </div>
  );
}
