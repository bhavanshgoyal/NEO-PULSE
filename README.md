![Neo-Pulse Banner](frontend/assets/you_vs_you.jpg)

# Neo-Pulse

**Live Demo:** https://<your-neo-pulse-url>.onrender.com *(Hosted on Render Free Tier — allow ~40s to wake on first visit)*

Neo-Pulse is a full-stack stress analytics and psychological profiling web application powered by a **FastAPI** inference backend and a multi-page vanilla JavaScript frontend. It runs a serialized **StandardScaler -> PCA -> SVM** pipeline (`scikit-learn`) trained on 15 psychological and academic metrics to predict stress levels, sleep deprivation, and screen-time impact, paired with live Server-Sent Events (SSE) streaming, dynamic charts, and a **Three.js** WebGL visualization.

---

## Key Features

- **ML Inference Pipeline:** Loads serialized `StandardScaler`, `PCA`, and `SVM` models (`backend/models/`) at startup to score 15 psychological inputs (anxiety, self-esteem, academic pressure, social support, etc.) without per-request disk I/O overhead.
- **Live Stream Mode (SSE):** Streams simulated biometric telemetry into the dashboard via Server-Sent Events alongside interactive charting (`charts.js`).
- **3D WebGL Scene & Reactive Companion:** Renders a `Three.js` neural background (`three-scene.js`) and animated SVG companion (`mascot.js`) that adjust dynamically to stress and anxiety scores.
- **Custom Static Build & Visual QA:** Compiles shared HTML partials (`frontend/partials/nav.html`) via `tools/build.py` / `tools/build.js` and includes headless layout, viewport-height, and console-error checks under `tools/visual-check/`.

---

## Tech Stack

- **Frontend:** HTML5, Modular CSS (`tokens.css`, Grid, Flexbox), Vanilla JavaScript (ES6 Modules), Three.js, Anime.js
- **Backend & ML:** Python 3.12, FastAPI, Uvicorn, Scikit-learn (StandardScaler, PCA, SVM), Pandas
- **Tooling & Deployment:** Node.js / Python HTML partial builder, headless visual-check scripts, Render Blueprint (`render.yaml`)

---

## Running Locally

### 1. Clone the repository
```bash
git clone [https://github.com/bhavanshgoyal/neo-pulse.git](https://github.com/bhavanshgoyal/neo-pulse.git)
cd neo-pulse
```

### 2. Install Python dependencies
```bash
python -m venv .venv
.venv\Scripts\activate          # Windows; use `source .venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
```

### 3. Build frontend HTML partials
Run either the Python or Node.js build script:
```bash
python tools/build.py
# or: node tools/build.js
```

### 4. Start the FastAPI server
```bash
uvicorn backend.main:app --reload
```

Open **`http://127.0.0.1:8000/dashboard.html`** in your browser (or visit `/docs` for the FastAPI Swagger explorer).

---

## Deployment (Render)

This repository includes `render.yaml` and `.python-version` for Render deployment.

### Option A: Render Blueprint (Recommended)
1. In Render, click **New + -> Blueprint** and connect `bhavanshgoyal/neo-pulse`.
2. Render automatically reads `render.yaml` (`python tools/build.py && pip install -r requirements.txt`, Uvicorn start command, and `/health` check).

### Option B: Manual Web Service
1. Create a **Web Service** (Runtime: **Python 3**) connected to this repository.
2. **Build Command:**
   ```bash
   python tools/build.py && pip install -r requirements.txt
   ```
3. **Start Command:**
   ```bash
   uvicorn backend.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"
   ```
4. **Health Check Path:** `/health` *(optional: set `NEURO_PULSE_CORS_ORIGINS` to your production URL)*.

---

## Project Structure

```text
neo-pulse/
|-- archive/                 # Source stress datasets (CSV)
|-- backend/
|   |-- models/              # Serialized StandardScaler, PCA, and SVM (.pkl)
|   `-- main.py              # FastAPI server, SSE stream, and ML inference
|-- frontend/
|   |-- assets/              # Banner, logo.webp, and custom SVG icons
|   |-- css/                 # Design tokens and page stylesheets
|   |-- js/                  # Modular JS (app, api, charts, mascot, three-scene)
|   |-- partials/            # Shared navigation partial
|   |-- index.html           # Landing page
|   |-- dashboard.html       # Interactive profiling dashboard
|   |-- science.html         # Model methodology breakdown
|   `-- presenter.html       # Presentation view
|-- tools/
|   |-- build.py / build.js  # HTML partial build scripts
|   `-- visual-check/        # Automated layout, height, error, and screenshot checks
|-- render.yaml              # Render Blueprint configuration
|-- requirements.txt         # Python dependencies
`-- README.md
```
