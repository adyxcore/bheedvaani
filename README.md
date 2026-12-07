<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/hero-light.svg">
  <img alt="BheedVaani: a heatmap of two crowds meeting at a narrow corridor, with a radio dispatch card" src="assets/hero-dark.svg" width="100%">
</picture>

<img src="assets/chips.svg" alt="MIT, FastAPI, NumPy, Groq and LLaMA 3.1, React and Vite, WebSocket at 10 Hz" width="100%">

**भीड़वाणी** means *the voice of the crowd*.<br>
BheedVaani predicts dangerous bottlenecks while there is still time to act, then writes the radio call for the people on the ground.

</div>

<img src="assets/divider.svg" alt="" width="100%">

## The brief

On **10 February 2013**, at Allahabad railway station during the Kumbh Mela, opposing crowds were directed onto a narrow footbridge at the same time. At least **36 people died**.

The warning signs were density and direction, and they were visible before the crush. A schematic of the failure, with darker blocks meaning tighter packing:

```text
  flow A                                                    flow B
  ░░░░░▒▒▒▒▓▓▓▓████                              ████▓▓▓▓▒▒▒▒░░░░░
  ░░░░░▒▒▒▒▓▓▓▓████══════════════════════════════████▓▓▓▓▒▒▒▒░░░░░
  ░░░░░▒▒▒▒▓▓▓▓████  ▶ ▶ ▶ ▶ ▶ ▶ ◀ ◀ ◀ ◀ ◀ ◀ ◀  ████▓▓▓▓▒▒▒▒░░░░░
  ░░░░░▒▒▒▒▓▓▓▓████══════════════════════════════████▓▓▓▓▒▒▒▒░░░░░
  ░░░░░▒▒▒▒▓▓▓▓████                              ████▓▓▓▓▒▒▒▒░░░░░
  ░ clear   ▒ busy   ▓ tight   █ critical (density above 0.6)
```

BheedVaani is built on one bet: an early warning, delivered as a plain instruction to a steward, could prevent a night like that.

<img src="assets/divider.svg" alt="" width="100%">

## What the console does

| Capability | What you get |
|:--|:--|
| **Layout editor** | Draw walls, entry gates and exit gates on a live grid. |
| **Crowd simulation** | Agents navigate a BFS distance field and move according to local density. |
| **Bottleneck detection** | Any zone with density above 0.6 is flagged as critical in real time. |
| **Predictive layer** | Linear slope forecasting over the last 10 ticks warns before a bottleneck forms. |
| **Live AI dispatch** | Groq LLaMA 3.1 writes a fresh radio instruction for every alert. |
| **Comparison mode** | Ideal (100%) and realistic (30%) compliance run side by side. |
| **Presets** | The Kumbh Mela 2013 Allahabad footbridge and a generic stadium. |
| **Auto-escalation** | If a bottleneck persists, rerouting is forced automatically. |

Every alert is in one of three states:

| State | Meaning |
|:--|:--|
| 🟡 **Predicted** | Density in a zone is rising and is forecast to cross the threshold. |
| 🔴 **Confirmed** | Density in a zone is already above 0.6. |
| 🚨 **Escalated** | The bottleneck persisted, so forced rerouting kicks in. |

<img src="assets/divider.svg" alt="" width="100%">

## How a warning travels

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/signal-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/signal-light.svg">
  <img alt="Signal path in five steps: agents move, density measured, slope projected, word sent, console updates" src="assets/signal-dark.svg" width="100%">
</picture>

1. **Agents** spawn at entry gates and walk toward the exits along a pre-computed BFS distance field.
2. Every tick a **density grid** is computed. Cells above 0.6 become confirmed bottlenecks.
3. The **predictive layer** tracks each cell's density slope over the last 10 ticks, projects it forward, and clusters rising zones into predicted warnings.
4. Predicted and confirmed warnings go to the **Groq API**, which writes a unique radio message for each alert.
5. The **frontend** receives the whole state over WebSocket at 10 Hz and draws the heatmap, the agents and the dispatch feed.

<img src="assets/divider.svg" alt="" width="100%">

## What the radio says

An illustrative log. The real text is generated live for each alert, so no two calls read alike.

```text
[T+00:41]  PREDICTED   gate B corridor, density rising
           >> Gate B team, slow the inflow. Hold at the barrier and watch the corridor mouth.

[T+00:52]  CONFIRMED   gate B corridor, density above 0.6
           >> Gate B, stop entry now. Wave the crowd toward Exit C. Nobody onto the bridge.

[T+01:10]  ESCALATED   gate B corridor, still critical
           >> Forced reroute is live. All stewards to the bridge approaches, clear the east side first.
```

No Groq key? The system falls back to hardcoded emergency templates, so **dispatch always works**.

<img src="assets/divider.svg" alt="" width="100%">

## Ideal versus real

People do not all follow instructions. Comparison mode runs the same layout twice, once with **100%** compliance and once with a realistic **30%**, so you can see how much a plan depends on people actually obeying it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/compare-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/compare-light.svg">
  <img alt="The same layout twice: cool at 100 percent compliance, hot at the corridor at 30 percent compliance" src="assets/compare-dark.svg" width="100%">
</picture>

<img src="assets/divider.svg" alt="" width="100%">

## Power it on

**Backend**

```bash
cd backend
python -m venv venv

# Windows
.\venv\Scripts\activate
# Mac / Linux
# source venv/bin/activate

pip install -r requirements.txt

# Optional: your Groq key (see below)
$env:GROQ_API_KEY="your_groq_key_here"     # PowerShell
# export GROQ_API_KEY="your_groq_key_here" # Mac / Linux

uvicorn main:app --reload --port 8000
```

**Frontend**

```bash
cd frontend
npm install
npm run dev -- --port 3000
```

Open **http://localhost:3000**.

## Giving the radio a voice

A free Groq key is all it takes.

1. Go to [console.groq.com](https://console.groq.com/) and sign in with Google.
2. Open **API Keys** and choose **Create API Key**.
3. Copy the key (it starts with `gsk_`).
4. Set it as `GROQ_API_KEY` before starting the backend.

<img src="assets/divider.svg" alt="" width="100%">

## Under the hood

| Layer | Technology |
|:--|:--|
| Backend | FastAPI, Python |
| Simulation | NumPy, custom BFS physics |
| AI dispatch | Groq API, LLaMA 3.1 8B Instant |
| Frontend | React, Vite |
| Realtime | WebSocket |

## A note on scope

This simulation is an approximation for educational and research purposes. It is **not** an exact spatial reconstruction of any real event, and the 2013 footbridge preset is a tribute to what went wrong, not a record of it.

## License

MIT

<div align="center">

<img src="assets/divider.svg" alt="" width="100%">

*Built so the warning arrives before the crowd does.*

</div>
