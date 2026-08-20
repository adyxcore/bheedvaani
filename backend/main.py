import asyncio
import os
import json
import time
import copy

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from simulation import SimulationEngine, create_kumbh_preset, create_stadium_preset
from llm_client import generate_dispatch, generate_predictive_dispatch

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active_connections.append(ws)

    def disconnect(self, ws: WebSocket):
        if ws in self.active_connections:
            self.active_connections.remove(ws)

    async def broadcast(self, message: str):
        dead = []
        for ws in self.active_connections:
            try:
                await ws.send_text(message)
            except:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

manager = ConnectionManager()

# ── Global state ──────────────────────────────────
engine = create_kumbh_preset()
engine_b = None          # second engine for comparison mode
is_running = False
comparison_mode = False

def get_layout_response(eng):
    return {
        "width": eng.width,
        "height": eng.height,
        "obstacles": eng.grid.tolist(),
        "gates": eng.gates,
    }

# ── Endpoints ─────────────────────────────────────

@app.get("/api/layout/{preset}")
async def load_preset(preset: str):
    global engine, is_running
    is_running = False
    if preset == "kumbh":
        engine = create_kumbh_preset()
    elif preset == "stadium":
        engine = create_stadium_preset()
    return get_layout_response(engine)

@app.post("/api/simulation/start")
async def start_sim():
    global is_running
    is_running = True
    return {"status": "started"}

@app.post("/api/simulation/stop")
async def stop_sim():
    global is_running
    is_running = False
    return {"status": "stopped"}

@app.post("/api/simulation/reset")
async def reset_sim():
    global engine, is_running
    is_running = False
    engine.agents = []
    engine.bottlenecks = []
    engine.predicted_bottlenecks = []
    engine.cell_history = {}
    engine.density_grid[:] = 0
    engine.tick_count = 0
    engine.arrival_queue = []
    engine.escalation_level = {}
    return {"status": "reset"}

@app.post("/api/simulation/spawn")
async def spawn(count: int = 50, gate_id: str = None, target_id: str = None):
    entry_gates = [k for k, v in engine.gates.items() if v['type'] == 'entry']
    exit_gates  = [k for k, v in engine.gates.items() if v['type'] == 'exit']
    if not entry_gates or not exit_gates:
        return {"status": "error"}
    actual_gate   = gate_id if gate_id in entry_gates else entry_gates[0]
    actual_target = target_id if target_id in exit_gates else exit_gates[0]
    engine.spawn_agents(count, actual_gate, actual_target)
    return {"status": "spawned", "gate": actual_gate, "target": actual_target}

@app.post("/api/simulation/schedule")
async def schedule_arrival(crowd_size: int = 500, curve: str = "surge"):
    """Schedule a timed arrival curve."""
    entry_gates = [k for k, v in engine.gates.items() if v['type'] == 'entry']
    exit_gates  = [k for k, v in engine.gates.items() if v['type'] == 'exit']
    if not entry_gates or not exit_gates:
        return {"status": "error", "message": "No gates"}
    engine.schedule_arrival_curve(crowd_size, curve, entry_gates[0], exit_gates[0])
    return {"status": "scheduled", "crowd_size": crowd_size, "curve": curve}

@app.post("/api/simulation/reroute")
async def reroute(compliance: int, target_id: str = None):
    exit_gates = [k for k, v in engine.gates.items() if v['type'] == 'exit']
    if not exit_gates:
        return {"status": "error"}
    actual_target = target_id if target_id in exit_gates else exit_gates[-1]
    engine.set_reroute(compliance, actual_target)
    return {"status": "rerouted", "compliance": compliance}

@app.post("/api/grid/obstacle")
async def toggle_obstacle(x: int, y: int, action: str = "add"):
    """Add or remove an obstacle cell. Recomputes distance fields."""
    if action == "add":
        engine.add_obstacle(x, y, 1, 1)
    else:
        engine.remove_obstacle(x, y)
    engine.recompute_distance_fields()
    return {"status": action, "x": x, "y": y}

@app.post("/api/grid/gate")
async def add_gate(x: int, y: int, gate_id: str, gate_type: str):
    existing = engine.gates.get(gate_id)
    cells = existing['cells'] if existing else []
    cells.append((x, y))
    engine.add_gate(gate_id, gate_type, cells)
    engine.recompute_distance_fields()
    return {"status": "added", "gate_id": gate_id}

@app.post("/api/grid/erase")
async def erase_cell(x: int, y: int):
    """Universal eraser: removes obstacle or gate cell at (x,y)."""
    engine.remove_obstacle(x, y)
    
    # Remove from any gates
    for gate_id, gate in engine.gates.items():
        if (x, y) in gate['cells']:
            gate['cells'].remove((x, y))
            
    engine.recompute_distance_fields()
    return {"status": "erased", "x": x, "y": y}

# Comparison mode
@app.post("/api/comparison/start")
async def start_comparison(crowd_size: int = 300, curve: str = "surge"):
    global engine, engine_b, comparison_mode, is_running
    comparison_mode = True
    is_running = True

    # Engine A = ideal (100% compliance)
    # Routes crowd to the ALTERNATE exit from the start — AI rerouting works perfectly, no jam
    engine = create_kumbh_preset()
    entry_gates = [k for k, v in engine.gates.items() if v['type'] == 'entry']
    exit_gates  = [k for k, v in engine.gates.items() if v['type'] == 'exit']
    ideal_target = exit_gates[-1]   # alternate exit — the AI has pre-distributed the crowd
    engine.schedule_arrival_curve(crowd_size, curve, entry_gates[0], ideal_target)
    engine.current_compliance = 100

    # Engine B = realistic (30% compliance)
    # Routes everyone to the primary exit — most people ignore rerouting, jam forms
    engine_b = create_kumbh_preset()
    realistic_target = exit_gates[0]   # primary exit — overcrowded, bottleneck guaranteed
    engine_b.schedule_arrival_curve(crowd_size, curve, entry_gates[0], realistic_target)
    engine_b.current_compliance = 30

    return {"status": "comparison started"}

@app.post("/api/comparison/stop")
async def stop_comparison():
    global comparison_mode, is_running
    comparison_mode = False
    is_running = False
    return {"status": "stopped"}

# ── WebSocket & loop ───────────────────────────────

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await manager.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(ws)

async def simulation_loop():
    last_dispatch_time: dict[str, float] = {}

    while True:
        if is_running and manager.active_connections:
            # Step engine A (always)
            escalations = engine.step()
            state = engine.get_state()

            # Remove density grid from broadcast (bandwidth)
            state_slim = {k: v for k, v in state.items() if k != 'density_grid'}

            # Comparison mode: step engine B too
            if comparison_mode and engine_b is not None:
                engine_b.step()
                state_b = engine_b.get_state()
                state_slim['comparison'] = {k: v for k, v in state_b.items() if k != 'density_grid'}

            # Auto-escalation dispatch
            now = time.time()
            # Enforce a global 4-second delay between ANY dispatch messages so the UI is readable
            can_dispatch_globally = (now - last_dispatch_time.get('global', 0) > 4)

            for esc in escalations:
                zone = esc['zone']
                if can_dispatch_globally and now - last_dispatch_time.get(zone + '_esc', 0) > 15:
                    state_slim['dispatch'] = {
                        'zone': zone,
                        'text': esc['message'],
                        'timestamp': now,
                        'level': esc['level'],
                        'type': 'escalation'
                    }
                    last_dispatch_time[zone + '_esc'] = now
                    last_dispatch_time['global'] = now
                    can_dispatch_globally = False

            # Normal bottleneck dispatch (HF API)
            if not escalations and can_dispatch_globally:
                for b in state_slim.get('bottlenecks', []):
                    zone = b['id']
                    if now - last_dispatch_time.get(zone, 0) > 12:
                        suggested = b.get('suggested_route', {})
                        rec_gate = suggested.get('label') if suggested else None
                        rec_density = suggested.get('density_pct') if suggested else None
                        text = generate_dispatch(zone, b['severity'], recommended_gate=rec_gate, gate_density_pct=rec_density)
                        state_slim['dispatch'] = {
                            'zone': zone,
                            'text': text,
                            'timestamp': now,
                            'level': 0,
                            'type': 'hf'
                        }
                        last_dispatch_time[zone] = now
                        last_dispatch_time['global'] = now
                        can_dispatch_globally = False
                        break

                # Predictive dispatch — only fires if no confirmed bottleneck dispatch this tick
                if 'dispatch' not in state_slim and can_dispatch_globally:
                    for p in state_slim.get('predicted_bottlenecks', []):
                        zone = p['id']
                        cooldown_key = zone + '_pred'
                        if now - last_dispatch_time.get(cooldown_key, 0) > 15:
                            suggested = p.get('suggested_route', {})
                            rec_gate = suggested.get('label') if suggested else None
                            rec_density = suggested.get('density_pct') if suggested else None
                            text = generate_predictive_dispatch(
                                zone,
                                p['current_density'],
                                p['ticks_until'],
                                p['confidence'],
                                recommended_gate=rec_gate,
                                gate_density_pct=rec_density
                            )
                            state_slim['dispatch'] = {
                                'zone': zone,
                                'text': text,
                                'timestamp': now,
                                'level': -1,          # -1 = predictive (below warning level)
                                'type': 'predicted',
                                'ticks_until': p['ticks_until'],
                                'confidence': p['confidence'],
                                'suggested_route': p.get('suggested_route')
                            }
                            last_dispatch_time[cooldown_key] = now
                            last_dispatch_time['global'] = now
                            break

            await manager.broadcast(json.dumps(state_slim))

        await asyncio.sleep(0.1)  # 10 ticks/sec

@app.on_event("startup")
async def startup():
    asyncio.create_task(simulation_loop())
