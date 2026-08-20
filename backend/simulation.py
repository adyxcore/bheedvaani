import random
import math
import numpy as np
from collections import deque
from scipy.ndimage import gaussian_filter

class Agent:
    def __init__(self, id, x, y, target_exit_id):
        self.id = id
        self.x = x
        self.y = y
        self.target_exit_id = target_exit_id
        self.is_compliant = True
        self.original_target = target_exit_id
        self.dynamic_routing = False

class SimulationEngine:
    def __init__(self, width=60, height=40):
        self.width = width
        self.height = height
        self.grid = np.zeros((self.height, self.width), dtype=int)
        self.gates = {}
        self.agents = []
        self.agent_counter = 0
        self.distance_fields = {}
        self.density_grid = np.zeros((self.height, self.width), dtype=float)
        self.tick_count = 0
        self.bottlenecks = []

        # Arrival curve state
        self.arrival_queue = []      # list of (tick_to_spawn, count, entry_gate, target_exit)
        self.crowd_size = 0

        # Escalation tracking: zone_id -> ticks_congested_under_rerouting
        self.escalation_counters = {}
        self.current_compliance = 50
        self.escalation_level = {}   # zone_id -> 0,1,2

        # Predictive layer state
        # Only tracks cells with density > 0.05 — cheap, not the full grid
        self.cell_history: dict[tuple, deque] = {}   # (x,y) -> deque of last 10 density values
        self.predicted_bottlenecks: list[dict] = []  # pre-critical warning zones
        self.PREDICTION_HORIZON = 50   # ticks: warn if critical within this many ticks
        self.DENSITY_THRESHOLD  = 0.6  # must match detect_bottlenecks threshold

    def add_obstacle(self, x, y, w, h):
        for iy in range(y, min(y+h, self.height)):
            for ix in range(x, min(x+w, self.width)):
                self.grid[iy, ix] = 1

    def remove_obstacle(self, x, y):
        if 0 <= y < self.height and 0 <= x < self.width:
            self.grid[y, x] = 0

    def add_gate(self, gate_id, gate_type, cells):
        self.gates[gate_id] = {'type': gate_type, 'cells': cells}

    def remove_gate(self, gate_id):
        if gate_id in self.gates:
            del self.gates[gate_id]

    def recompute_distance_fields(self):
        self.distance_fields = {}
        for gate_id, gate in self.gates.items():
            if gate['type'] == 'exit':
                self.distance_fields[gate_id] = self._bfs_distance(gate['cells'])

    def _bfs_distance(self, target_cells):
        dist = np.full((self.height, self.width), 9999.0)
        queue = deque()
        for x, y in target_cells:
            if 0 <= y < self.height and 0 <= x < self.width:
                dist[y, x] = 0
                queue.append((x, y))

        dirs = [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(-1,1),(1,-1),(1,1)]
        while queue:
            cx, cy = queue.popleft()
            cd = dist[cy, cx]
            for dx, dy in dirs:
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < self.width and 0 <= ny < self.height:
                    if self.grid[ny, nx] == 1:
                        continue
                    cost = 1.414 if dx != 0 and dy != 0 else 1.0
                    if cd + cost < dist[ny, nx]:
                        dist[ny, nx] = cd + cost
                        queue.append((nx, ny))
        return dist

    def schedule_arrival_curve(self, total_crowd, curve_type, entry_gate_id, target_exit_id):
        """
        Schedule agents to arrive over time based on curve_type:
          slow   — trickle over 300 ticks
          steady — uniform over 150 ticks
          surge  — rapid burst over 50 ticks
        """
        self.crowd_size = total_crowd
        self.arrival_queue = []

        if curve_type == 'waves':
            wave_count = 3
            per_wave = total_crowd // wave_count
            interval_between_waves = 50
            t = self.tick_count
            spawned = 0
            for i in range(wave_count):
                this_wave = per_wave if i < wave_count - 1 else total_crowd - spawned
                self.arrival_queue.append((t, this_wave, entry_gate_id, target_exit_id))
                spawned += this_wave
                t += interval_between_waves
            return

        if curve_type == 'slow':
            ticks = 300
            batch = max(1, total_crowd // ticks)
            interval = 3
        elif curve_type == 'steady':
            ticks = 150
            batch = max(1, total_crowd // ticks)
            interval = 1
        else:  # surge
            ticks = 50
            batch = max(1, total_crowd // ticks)
            interval = 1

        spawned = 0
        t = self.tick_count
        while spawned < total_crowd:
            this_batch = min(batch, total_crowd - spawned)
            self.arrival_queue.append((t, this_batch, entry_gate_id, target_exit_id))
            spawned += this_batch
            t += interval

    def spawn_agents(self, count, entry_gate_id, target_exit_id):
        gate = self.gates.get(entry_gate_id)
        if not gate or gate['type'] != 'entry': return
        cells = gate['cells']
        if not cells: return
        for _ in range(count):
            x, y = random.choice(cells)
            self.agents.append(Agent(self.agent_counter, x, y, target_exit_id))
            self.agent_counter += 1

    def set_reroute(self, compliance_percent, new_target_exit_id):
        self.current_compliance = compliance_percent
        for agent in self.agents:
            if random.random() < (compliance_percent / 100.0):
                agent.dynamic_routing = True
                agent.is_compliant = True
            else:
                agent.dynamic_routing = False
                agent.is_compliant = False
                agent.target_exit_id = agent.original_target

    def _auto_escalate(self):
        """
        If a bottleneck has been active for >30 ticks despite having compliance > 0,
        automatically force more agents towards alternative exits.
        """
        exit_gates = [k for k, v in self.gates.items() if v['type'] == 'exit']
        if len(exit_gates) < 2:
            return []

        escalation_events = []
        for b in self.bottlenecks:
            if not b['active']:
                continue
            zone = b['id']
            duration = self.tick_count - b['first_seen']

            # Track escalation levels per zone
            if zone not in self.escalation_level:
                self.escalation_level[zone] = 0

            prev_level = self.escalation_level[zone]

            if duration > 80 and prev_level < 2:
                self.escalation_level[zone] = 2
                # Use engine's compliance rate if set (e.g. for comparison mode), otherwise default 90%
                compliance_prob = (self.current_compliance / 100.0) if getattr(self, 'current_compliance', None) is not None else 0.9
                
                for agent in self.agents:
                    if random.random() < compliance_prob:
                        agent.dynamic_routing = True
                escalation_events.append({
                    'zone': zone,
                    'level': 2,
                    'message': f'Zone {zone}: Congestion critical for {duration} ticks. Forced reroute — {int(compliance_prob*100)}% of agents redirected to alternate exit. Immediate ground action required.'
                })
            elif duration > 40 and prev_level < 1:
                self.escalation_level[zone] = 1
                compliance_prob = (self.current_compliance / 100.0) if getattr(self, 'current_compliance', None) is not None else 0.6
                
                for agent in self.agents:
                    if random.random() < compliance_prob:
                        agent.dynamic_routing = True
                escalation_events.append({
                    'zone': zone,
                    'level': 1,
                    'message': f'Zone {zone}: Congestion persists at {duration} ticks. Escalating reroute — {int(compliance_prob*100)}% of agents redirected. Deploy staff to alternate exit now.'
                })

        return escalation_events

    def step(self):
        self.tick_count += 1

        # Process arrival queue
        pending = []
        for item in self.arrival_queue:
            tick_to_spawn, count, entry, target = item
            if self.tick_count >= tick_to_spawn:
                self.spawn_agents(count, entry, target)
            else:
                pending.append(item)
        self.arrival_queue = pending

        # Periodically re-evaluate target for dynamically routed agents
        if self.tick_count % 5 == 0:
            exit_gates = [k for k, v in self.gates.items() if v['type'] == 'exit']
            if len(exit_gates) > 1:
                # Precompute how many agents are targeting each gate to balance load
                target_counts = {exit_id: 0 for exit_id in exit_gates}
                for a in self.agents:
                    if a.target_exit_id in target_counts:
                        target_counts[a.target_exit_id] += 1

                for agent in self.agents:
                    if getattr(agent, 'dynamic_routing', False):
                        best_exit = None
                        best_cost = float('inf')
                        for exit_id in exit_gates:
                            df = self.distance_fields.get(exit_id)
                            if df is None: continue
                            base_dist = df[agent.y, agent.x]
                            if base_dist == float('inf'): continue
                            
                            # Combine BFS distance + penalty for how heavily targeted this gate is.
                            # This causes agents to naturally flow into under-utilized exits.
                            cost = base_dist + (target_counts[exit_id] * 0.2)
                            
                            if cost < best_cost:
                                best_cost = cost
                                best_exit = exit_id
                                
                        if best_exit:
                            # Update target counts so the next agent evaluates the new balance
                            if agent.target_exit_id in target_counts:
                                target_counts[agent.target_exit_id] -= 1
                            agent.target_exit_id = best_exit
                            target_counts[best_exit] += 1

        # Movement
        occupied = np.zeros((self.height, self.width), dtype=int)
        for a in self.agents:
            if 0 <= a.y < self.height and 0 <= a.x < self.width:
                occupied[a.y, a.x] = 1

        new_agents = []
        moves = {}
        dirs = [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(-1,1),(1,-1),(1,1)]

        for agent in self.agents:
            target_df = self.distance_fields.get(agent.target_exit_id)
            if target_df is None:
                new_agents.append(agent)
                continue
            current_dist = target_df[agent.y, agent.x]
            if current_dist == 0:
                continue  # reached exit

            best_moves = []
            for dx, dy in dirs:
                nx, ny = agent.x + dx, agent.y + dy
                if 0 <= nx < self.width and 0 <= ny < self.height:
                    if self.grid[ny, nx] == 1:
                        continue
                    dist = target_df[ny, nx]
                    if dist < current_dist:
                        # Penalize high-density cells to make agents avoid crowds
                        density_penalty = self.density_grid[ny, nx] * 0.5
                        best_moves.append((nx, ny, dist + density_penalty))

            if best_moves:
                best_moves.sort(key=lambda m: m[2])
                chosen_move = None
                for nx, ny, _ in best_moves:
                    if occupied[ny, nx] == 0:
                        chosen_move = (nx, ny)
                        break
                if chosen_move:
                    if chosen_move not in moves:
                        moves[chosen_move] = []
                    moves[chosen_move].append(agent)
                else:
                    stay = (agent.x, agent.y)
                    if stay not in moves:
                        moves[stay] = []
                    moves[stay].append(agent)
            else:
                stay = (agent.x, agent.y)
                if stay not in moves:
                    moves[stay] = []
                moves[stay].append(agent)

        for pos, competing in moves.items():
            nx, ny = pos
            if len(competing) == 1:
                competing[0].x, competing[0].y = nx, ny
                new_agents.append(competing[0])
            else:
                winner = random.choice(competing)
                winner.x, winner.y = nx, ny
                new_agents.append(winner)
                for loser in competing:
                    if loser != winner:
                        new_agents.append(loser)

        self.agents = new_agents

        # Density grid
        current_density = np.zeros((self.height, self.width), dtype=float)
        for a in self.agents:
            if 0 <= a.y < self.height and 0 <= a.x < self.width:
                current_density[a.y, a.x] += 1.0
        smoothed = gaussian_filter(current_density, sigma=1.2)
        self.density_grid = self.density_grid * 0.85 + smoothed * 0.15

        self.detect_bottlenecks()
        self.update_predictions()   # predictive layer — runs after density is updated


        # Auto-escalate
        return self._auto_escalate()

    def _find_best_gate(self, exclude_gate_id=None, source_x=None, source_y=None):
        """
        Find the exit gate with the lowest average density in its cells.
        Excludes the congested gate.
        Returns a dict: {gate_id, x, y, density_pct, label}
        """
        best = None
        best_density = float('inf')

        for gate_id, gate in self.gates.items():
            if gate['type'] != 'exit':
                continue
            if not gate['cells']:
                continue

            # Skip the explicitly excluded gate
            if gate_id == exclude_gate_id:
                continue

            # Average density across gate cells
            total = 0.0
            for gx, gy in gate['cells']:
                if 0 <= gy < self.height and 0 <= gx < self.width:
                    total += float(self.density_grid[gy, gx])
            avg_density = total / len(gate['cells'])

            if avg_density < best_density:
                best_density = avg_density
                
                # Visual target: point to the part of the gate that is closest to the bottleneck
                if source_x is not None and source_y is not None:
                    closest_cell = min(gate['cells'], key=lambda c: math.dist((c[0], c[1]), (source_x, source_y)))
                    cx, cy = closest_cell[0], closest_cell[1]
                else:
                    cx = sum(c[0] for c in gate['cells']) // len(gate['cells'])
                    cy = sum(c[1] for c in gate['cells']) // len(gate['cells'])
                
                # Convert density to a readable percentage (0.6 = 100% critical)
                density_pct = min(100, int((avg_density / 0.6) * 100))
                best = {
                    'gate_id': gate_id,
                    'x': cx,
                    'y': cy,
                    'density_pct': density_pct,
                    'label': gate_id.replace('_', ' ').upper()
                }

        return best

    def detect_bottlenecks(self):
        threshold = 0.6
        y_indices, x_indices = np.where(self.density_grid > threshold)
        if len(y_indices) > 0:
            cx = int(np.mean(x_indices))
            cy = int(np.mean(y_indices))
            severity = float(np.max(self.density_grid))
            found = False
            for b in self.bottlenecks:
                if math.dist((b['x'], b['y']), (cx, cy)) < 5:
                    b['severity'] = severity
                    b['active'] = True
                    b['last_seen'] = self.tick_count
                    found = True
                    break
            if not found:
                # Find which gate the crowd in this bottleneck is actually heading to
                congested_gate_id = None
                nearby_targets = []
                for a in self.agents:
                    if math.dist((a.x, a.y), (cx, cy)) < 15:  # Expanded radius
                        nearby_targets.append(a.original_target)
                
                if nearby_targets:
                    congested_gate_id = max(set(nearby_targets), key=nearby_targets.count)
                elif self.agents:
                    # Fallback to the most popular target exit in the whole simulation
                    all_targets = [a.original_target for a in self.agents]
                    congested_gate_id = max(set(all_targets), key=all_targets.count)
                
                best_gate = self._find_best_gate(exclude_gate_id=congested_gate_id, source_x=cx, source_y=cy)
                self.bottlenecks.append({
                    'id': f"Z-{cx}-{cy}",
                    'x': cx, 'y': cy,
                    'severity': severity,
                    'active': True,
                    'first_seen': self.tick_count,
                    'last_seen': self.tick_count,
                    'suggested_route': best_gate
                })
        for b in self.bottlenecks:
            if self.tick_count - b['last_seen'] > 10:
                b['active'] = False

    def update_predictions(self):
        """
        Predictive layer: track rolling density history for non-zero cells,
        compute linear slope, project when each rising cell will cross the
        critical threshold, and cluster warnings into predicted_bottleneck records.
        """
        T = self.DENSITY_THRESHOLD
        H = self.PREDICTION_HORIZON
        HISTORY_LEN = 10
        MIN_HISTORY  = 5   # need at least this many ticks before projecting

        # ── Step 1: update rolling history for active cells ──────────────────
        ys, xs = np.where(self.density_grid > 0.05)
        active_cells = set(zip(xs.tolist(), ys.tolist()))

        for (cx, cy) in active_cells:
            d = float(self.density_grid[cy, cx])
            if (cx, cy) not in self.cell_history:
                self.cell_history[(cx, cy)] = deque(maxlen=HISTORY_LEN)
            self.cell_history[(cx, cy)].append(d)

        # Prune cells that have gone cold (not in active set)
        cold = [k for k in self.cell_history if k not in active_cells]
        for k in cold:
            del self.cell_history[k]

        # ── Step 2: find rising cells below threshold ─────────────────────────
        rising_cells = []   # list of (cx, cy, current_density, ticks_until_critical, confidence)

        for (cx, cy), hist in self.cell_history.items():
            if len(hist) < MIN_HISTORY:
                continue
            arr = np.array(hist)
            current = arr[-1]

            # Already confirmed bottleneck — skip, let detect_bottlenecks handle it
            if current >= T:
                continue

            # Simple linear slope: fit over the window
            n = len(arr)
            x_vals = np.arange(n, dtype=float)
            # slope via least-squares formula
            x_mean = x_vals.mean()
            slope = float(np.dot(x_vals - x_mean, arr - arr.mean()) /
                          (np.dot(x_vals - x_mean, x_vals - x_mean) + 1e-9))

            # Only care about rising cells
            if slope <= 0.001:
                continue

            # Project: ticks_until = (threshold - current) / slope_per_tick
            ticks_until = (T - current) / slope
            if ticks_until <= 0 or ticks_until > H:
                continue

            # Confidence: based on consistency of slope (low variance of diffs = high confidence)
            diffs = np.diff(arr)
            variance = float(np.var(diffs))
            if variance < 0.002:
                confidence = 'high'
            elif variance < 0.01:
                confidence = 'medium'
            else:
                confidence = 'low'

            rising_cells.append((cx, cy, current, ticks_until, confidence))

        # ── Step 3: cluster rising cells → predicted bottleneck zones ─────────
        if not rising_cells:
            self.predicted_bottlenecks = []
            return

        # Simple greedy clustering: group cells within 8 cells of each other
        used = [False] * len(rising_cells)
        clusters = []
        for i, cell_i in enumerate(rising_cells):
            if used[i]:
                continue
            group = [cell_i]
            used[i] = True
            for j, cell_j in enumerate(rising_cells):
                if used[j]:
                    continue
                if math.dist((cell_i[0], cell_i[1]), (cell_j[0], cell_j[1])) < 8:
                    group.append(cell_j)
                    used[j] = True
            clusters.append(group)

        new_predictions = []
        for group in clusters:
            cx   = int(np.mean([c[0] for c in group]))
            cy   = int(np.mean([c[1] for c in group]))
            # Use the cell with smallest ticks_until as the representative urgency
            urgency = min(c[3] for c in group)
            density = float(np.mean([c[2] for c in group]))
            # Majority-vote confidence from the group
            conf_votes = [c[4] for c in group]
            confidence = max(set(conf_votes), key=conf_votes.count)

            # Find which gate the crowd in this predicted bottleneck is actually heading to
            congested_gate_id = None
            nearby_targets = []
            for a in self.agents:
                if math.dist((a.x, a.y), (cx, cy)) < 15: # Expanded radius
                    nearby_targets.append(a.original_target)
            
            if nearby_targets:
                congested_gate_id = max(set(nearby_targets), key=nearby_targets.count)
            elif self.agents:
                all_targets = [a.original_target for a in self.agents]
                congested_gate_id = max(set(all_targets), key=all_targets.count)
                
            best_gate = self._find_best_gate(exclude_gate_id=congested_gate_id, source_x=cx, source_y=cy)
            new_predictions.append({
                'id':               f"P-{cx}-{cy}",
                'x':                cx,
                'y':                cy,
                'current_density':  round(density, 3),
                'ticks_until':      round(urgency, 1),
                'confidence':       confidence,
                'first_predicted':  self.tick_count,
                'suggested_route':  best_gate
            })

        self.predicted_bottlenecks = new_predictions

    def get_state(self):
        return {
            'tick': self.tick_count,
            'agents': [{'id': a.id, 'x': a.x, 'y': a.y, 'compliant': a.is_compliant} for a in self.agents],
            'bottlenecks': [b for b in self.bottlenecks if b['active']],
            'predicted_bottlenecks': self.predicted_bottlenecks,
            'queued_arrivals': len(self.arrival_queue),
            'density_grid': self.density_grid.tolist(),
        }


def create_kumbh_preset():
    """
    Approximation of Allahabad railway station footbridge layout.
    The bottleneck historically occurred at the narrow foot overbridge
    when opposing crowds surged to/from different platforms.
    APPROXIMATION ONLY — not an exact spatial reconstruction.
    """
    engine = SimulationEngine(width=100, height=60)
    # Top wall
    engine.add_obstacle(0, 0, 100, 10)
    # Platform 2 walls (narrow footbridge gap at x=40-45)
    engine.add_obstacle(0, 15, 40, 10)
    engine.add_obstacle(45, 15, 55, 10)
    # Platform 3 walls
    engine.add_obstacle(0, 30, 40, 10)
    engine.add_obstacle(45, 30, 55, 10)
    # Bottom wall
    engine.add_obstacle(0, 45, 100, 15)

    # Entry (crowded platform 1)
    engine.add_gate('entry_p1', 'entry', [(5,12),(10,12),(15,12),(20,12),(80,12),(85,12),(90,12)])
    # Exits on platforms 2 and 3
    engine.add_gate('exit_p2', 'exit', [(5,27),(10,27),(90,27),(95,27)])
    engine.add_gate('exit_p3', 'exit', [(5,42),(10,42),(90,42),(95,42)])

    engine.recompute_distance_fields()
    return engine


def create_stadium_preset():
    engine = SimulationEngine(width=100, height=60)
    # Central field/stage
    engine.add_obstacle(30, 20, 40, 20)
    # Concourse walls
    engine.add_obstacle(0, 0, 100, 5)
    engine.add_obstacle(0, 55, 100, 5)
    engine.add_obstacle(0, 0, 5, 60)
    engine.add_obstacle(95, 0, 5, 60)

    engine.add_gate('entry_north', 'entry', [(50,5),(45,5),(55,5)])
    engine.add_gate('entry_south', 'entry', [(50,55),(45,55),(55,55)])
    engine.add_gate('exit_left',   'exit',  [(5,20),(5,30),(5,40)])
    engine.add_gate('exit_right',  'exit',  [(95,20),(95,30),(95,40)])
    engine.add_gate('exit_north',  'exit',  [(30,5),(50,5),(70,5)])

    engine.recompute_distance_fields()
    return engine
