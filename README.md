# BheedVaani — Crowd Flow Safety System

**भीड़वाणी** | AI-Powered Crowd Bottleneck Prediction & Dispatch

BheedVaani is a real-time crowd simulation and safety management platform built to predict dangerous crowd bottlenecks **before** they happen, and automatically dispatch AI-generated instructions to ground staff.

---

## Features

- 🗺️ **Interactive Layout Editor** — Draw walls, entry gates, and exit gates on a live grid
- 🚶 **Physics-Based Crowd Simulation** — BFS distance field navigation, density-aware movement
- 🔴 **Bottleneck Detection** — Real-time flagging of critical density zones
- 🟡 **Predictive Layer** — Linear slope forecasting warns of bottlenecks *before* they form
- 🤖 **Live AI Dispatch** — Groq LLaMA 3.1 generates unique radio instructions per alert
- 📊 **Comparison Mode** — Side-by-side ideal (100%) vs realistic (30%) compliance simulation
- 🏟️ **Presets** — Kumbh Mela 2013 Allahabad footbridge + Generic Stadium layouts
- ⚡ **Auto-Escalation** — Automatic forced rerouting if bottleneck persists

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI + Python |
| Simulation | NumPy, custom BFS physics |
| AI Dispatch | Groq API (LLaMA 3.1 8B Instant) |
| Frontend | React + Vite |
| Realtime | WebSocket |

---

## Quick Start

### 1. Backend

```bash
cd backend
python -m venv venv
.\venv\Scripts\activate        # Windows
# source venv/bin/activate     # Mac/Linux
pip install -r requirements.txt

# Set your Groq API key
$env:GROQ_API_KEY="your_groq_key_here"

uvicorn main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev -- --port 3000
```

Open `http://localhost:3000`

---

## Getting a Groq API Key (Free)

1. Go to [console.groq.com](https://console.groq.com/)
2. Sign in with Google
3. Click **API Keys → Create API Key**
4. Copy the key (starts with `gsk_`)
5. Set it as `GROQ_API_KEY` before starting the backend

> If no key is provided, the system automatically falls back to hardcoded emergency templates — dispatch always works.

---

## How It Works

1. **Agents** spawn at entry gates and navigate toward exits using a pre-computed BFS distance field
2. Every tick, a **density grid** is computed — areas with density > 0.6 become confirmed bottlenecks
3. The **predictive layer** tracks density slope per cell over the last 10 ticks, projects forward, and clusters rising zones into predicted warnings
4. Predicted and confirmed warnings are sent to the **Groq API**, which generates unique radio dispatch messages for each alert
5. The **frontend** receives all state via WebSocket at 10Hz and renders the live heatmap, agent positions, and dispatch feed

---

## Inspiration

The 2013 Kumbh Mela stampede at Allahabad railway station (Feb 10, 2013) — at least 36 people died when opposing crowds were directed onto a narrow footbridge simultaneously.

BheedVaani is built with the goal that early AI warning systems could prevent such tragedies.

> *This simulation is an approximation for educational/research purposes — not an exact spatial reconstruction of any real event.*

---

## License

MIT
