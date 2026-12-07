<div align="center">

<img src="https://capsule-render.vercel.app/api?type=venom&color=0:0a1d4a,35:1fa2b8,65:ffc400,100:e8222e&height=270&section=header&text=BheedVaani&fontSize=76&fontColor=ffffff&animation=fadeIn&fontAlignY=40&desc=%E0%A4%AD%E0%A5%80%E0%A4%A1%E0%A4%BC%E0%A4%B5%E0%A4%BE%E0%A4%A3%E0%A5%80%20%C2%B7%20the%20voice%20of%20the%20crowd&descAlignY=62&descSize=22&descColor=fff3d6" width="100%" />

<a href="#">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=19&pause=1100&color=FFC400&center=true&vCenter=true&width=760&lines=%F0%9F%9F%A1+PREDICTED%3A+gate+B+corridor%2C+density+rising;%F0%9F%94%B4+CONFIRMED%3A+gate+B%2C+stop+entry+now;%F0%9F%9A%A8+ESCALATED%3A+forced+reroute+is+live;%F0%9F%93%BB+Every+alert+gets+its+own+radio+call;%E2%8F%B1%EF%B8%8F+The+warning+should+arrive+before+the+crowd+does" alt="typing animation" />
</a>

<br/><br/>

![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![NumPy](https://img.shields.io/badge/NumPy-013243?style=for-the-badge&logo=numpy&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-LLaMA%203.1-F55036?style=for-the-badge)
![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-10%20Hz-FFC400?style=for-the-badge&labelColor=0a1d4a)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)

**[🔥 The Brief](#-the-brief)** &nbsp;•&nbsp; **[🎛️ Console](#️-what-the-console-does)** &nbsp;•&nbsp; **[📡 Signal Path](#-how-a-warning-travels)** &nbsp;•&nbsp; **[📻 Radio](#-what-the-radio-says)** &nbsp;•&nbsp; **[⚡ Power It On](#-power-it-on)**

</div>

<br/>

## 🔥 The Brief

> **भीड़वाणी** means *the voice of the crowd.*
> BheedVaani predicts dangerous bottlenecks **while there is still time to act**, then writes the radio call for the people on the ground.

On **10 February 2013**, at Allahabad railway station during the Kumbh Mela, opposing crowds were directed onto a narrow footbridge at the same time. At least **36 people died**.

The warning signs were **density and direction**, and they were visible before the crush. A schematic of the failure, with darker blocks meaning tighter packing:

```text
  flow A                                                    flow B
  ░░░░░▒▒▒▒▓▓▓▓████                              ████▓▓▓▓▒▒▒▒░░░░░
  ░░░░░▒▒▒▒▓▓▓▓████══════════════════════════════████▓▓▓▓▒▒▒▒░░░░░
  ░░░░░▒▒▒▒▓▓▓▓████  ▶ ▶ ▶ ▶ ▶ ▶ ◀ ◀ ◀ ◀ ◀ ◀ ◀  ████▓▓▓▓▒▒▒▒░░░░░
  ░░░░░▒▒▒▒▓▓▓▓████══════════════════════════════████▓▓▓▓▒▒▒▒░░░░░
  ░░░░░▒▒▒▒▓▓▓▓████                              ████▓▓▓▓▒▒▒▒░░░░░
  ░ clear   ▒ busy   ▓ tight   █ critical (density above 0.6)
```

BheedVaani is built on one bet: **an early warning, delivered as a plain instruction to a steward, could prevent a night like that.**

<br/>

## 🌡️ The Heat Scale

Everything in the console is read through one color ramp. Cool is safe, hot is a call to act.

```mermaid
flowchart LR
    A["🟦 CLEAR<br/>room to move"] --> B["🟨 BUSY<br/>watch it"] --> C["🟧 TIGHT<br/>density rising"] --> D["🟥 CRITICAL<br/>density above 0.6"]

    style A fill:#0a1d4a,color:#ffffff,stroke:#1fa2b8
    style B fill:#1fa2b8,color:#ffffff,stroke:#0a1d4a
    style C fill:#ffc400,color:#0a1d4a,stroke:#0a1d4a
    style D fill:#e8222e,color:#ffffff,stroke:#0a1d4a
```

<br/>

## 🎛️ What the Console Does

<table>
<tr>
<td width="50%" valign="top">

### 🧱 Layout Editor
Draw **walls, entry gates and exit gates** on a live grid.

</td>
<td width="50%" valign="top">

### 🧍 Crowd Simulation
Agents navigate a **BFS distance field** and move according to **local density**.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🔴 Bottleneck Detection
Any zone with density **above 0.6** is flagged as critical in real time.

</td>
<td width="50%" valign="top">

### 🔮 Predictive Layer
**Linear slope forecasting** over the last 10 ticks warns before a bottleneck forms.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📻 Live AI Dispatch
**Groq LLaMA 3.1** writes a fresh radio instruction for every alert.

</td>
<td width="50%" valign="top">

### ⚖️ Comparison Mode
**Ideal (100%)** and **realistic (30%)** compliance run side by side.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🗺️ Presets
The **Kumbh Mela 2013 Allahabad footbridge** and a **generic stadium**.

</td>
<td width="50%" valign="top">

### 🚨 Auto-Escalation
If a bottleneck persists, **rerouting is forced automatically**.

</td>
</tr>
</table>

<br/>

## 🚦 The Three Alert States

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Predicted: density rising, forecast to cross 0.6
    Predicted --> Confirmed: density above 0.6
    Confirmed --> Escalated: bottleneck persists
    Predicted --> [*]: density falls back
    Confirmed --> [*]: density clears
    Escalated --> [*]: forced reroute clears it
```

| Light | State | Meaning |
|:-:|:--|:--|
| 🟡 | **Predicted** | Density in a zone is rising and is forecast to cross the threshold. |
| 🔴 | **Confirmed** | Density in a zone is already above 0.6. |
| 🚨 | **Escalated** | The bottleneck persisted, so forced rerouting kicks in. |

<br/>

## 📡 How a Warning Travels

```mermaid
sequenceDiagram
    autonumber
    participant A as 🧍 Agents
    participant S as 🧮 Simulation
    participant P as 🔮 Predictor
    participant G as 📻 Groq
    participant C as 🖥️ Console

    A->>S: walk the BFS distance field to the exits
    S->>S: compute density grid every tick
    S->>P: density per cell
    P->>P: slope over last 10 ticks, cluster rising zones
    P->>G: predicted and confirmed warnings
    G->>C: a unique radio message for each alert
    S->>C: full state over WebSocket at 10 Hz
    C->>C: draw heatmap, agents and dispatch feed
```

1. **Agents** spawn at entry gates and walk toward the exits along a pre-computed BFS distance field.
2. Every tick a **density grid** is computed. Cells above 0.6 become confirmed bottlenecks.
3. The **predictive layer** tracks each cell's density slope over the last 10 ticks, projects it forward, and clusters rising zones into predicted warnings.
4. Predicted and confirmed warnings go to the **Groq API**, which writes a unique radio message for each alert.
5. The **frontend** receives the whole state over WebSocket at 10 Hz and draws the heatmap, the agents and the dispatch feed.

<br/>

## 📻 What the Radio Says

An illustrative log. The real text is generated live for each alert, so no two calls read alike.

```text
┌─ DISPATCH CHANNEL 1 ──────────────────────────────────────────────────┐
│                                                                       │
│ [T+00:41]  🟡 PREDICTED   gate B corridor, density rising             │
│            >> Gate B team, slow the inflow. Hold at the barrier       │
│               and watch the corridor mouth.                           │
│                                                                       │
│ [T+00:52]  🔴 CONFIRMED   gate B corridor, density above 0.6          │
│            >> Gate B, stop entry now. Wave the crowd toward Exit C.   │
│               Nobody onto the bridge.                                 │
│                                                                       │
│ [T+01:10]  🚨 ESCALATED   gate B corridor, still critical             │
│            >> Forced reroute is live. All stewards to the bridge     │
│               approaches, clear the east side first.                  │
│                                                                       │
└───────────────────────────────────────────────────────────────────────┘
```

> 🛟 **No Groq key?** The system falls back to hardcoded emergency templates, so **dispatch always works.**

<br/>

## ⚖️ Ideal vs Real

People do not all follow instructions. Comparison mode runs the **same layout twice**, once with **100%** compliance and once with a realistic **30%**, so you can see how much a plan depends on people actually obeying it.

```text
  SAME LAYOUT · SAME CROWD · DIFFERENT OBEDIENCE

  IDEAL     100% comply   ▏░░░░░░▒▒░░░░░░░░░░░░░░░░░░░▕   cool, flows through
  REALISTIC  30% comply   ▏░░░▒▒▓▓████▓▓▒▒░░░░░░░░░░░░▕   hot at the corridor
                                    ▲
                          bottleneck forms here
```

<br/>

## ⚡ Power It On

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

Open **http://localhost:3000** 🎉

<details>
<summary><b>🎙️ Giving the radio a voice (free Groq key)</b></summary>

<br/>

1. Go to [console.groq.com](https://console.groq.com/) and sign in with Google.
2. Open **API Keys** and choose **Create API Key**.
3. Copy the key (it starts with `gsk_`).
4. Set it as `GROQ_API_KEY` before starting the backend.

</details>

<br/>

## 🛠️ Under the Hood

<div align="center">

![FastAPI](https://img.shields.io/badge/-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/-Python-3776AB?style=flat-square&logo=python&logoColor=white)
![NumPy](https://img.shields.io/badge/-NumPy-013243?style=flat-square&logo=numpy&logoColor=white)
![Groq](https://img.shields.io/badge/-Groq-F55036?style=flat-square)
![React](https://img.shields.io/badge/-React-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/-Vite-646CFF?style=flat-square&logo=vite&logoColor=white)

</div>

| Layer | Technology |
|-------|------------|
| **Backend** | FastAPI, Python |
| **Simulation** | NumPy, custom BFS physics |
| **AI dispatch** | Groq API, LLaMA 3.1 8B Instant |
| **Frontend** | React, Vite |
| **Realtime** | WebSocket |

<br/>

## 🕯️ A Note on Scope

This simulation is an approximation for educational and research purposes. It is **not** an exact spatial reconstruction of any real event, and the 2013 footbridge preset is **a tribute to what went wrong, not a record of it.**

<br/>

## 📜 License

MIT

<br/>

<div align="center">

### ⭐ If BheedVaani resonates with you, drop a star! ⭐

*Built so the warning arrives before the crowd does.*

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:e8222e,35:ffc400,70:1fa2b8,100:0a1d4a&height=110&section=footer" width="100%" />

</div>
