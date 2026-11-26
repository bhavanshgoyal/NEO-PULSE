![You vs You](frontend/assets/you_vs_you.jpg)


# Neo-Pulse ðŸ§ âš¡

Neo-Pulse is an advanced, AI-powered mental health and psychological profiling dashboard. It features a sleek, Awwwards-inspired "bento grid" interface, a 3D neural network visualization, and a real-time interactive "Buddy" mascot that reacts to your inputs. 

Under the hood, it uses a Support Vector Machine (SVM) pipeline trained on 15 psychological and academic metrics to predict stress levels, sleep deprivation, and screen time impact.

![Neo-Pulse Dashboard Concept](frontend/assets/logo.png) *(Note: add your logo image here)*

---

## âœ¨ Key Features

- **Predictive AI Modeling:** Uses a trained `scikit-learn` SVM model and PCA dimensionality reduction to analyze 15 distinct psychological inputs (e.g., Anxiety, Self Esteem, Academic Pressure, Social Support).
- **Interactive Mascot (Pulse):** A fully animated, responsive SVG companion that reacts to your stress levels and "nudges" UI elements.
- **3D Neural Background:** A responsive `Three.js` background that dynamically changes its pulse speed and color based on your anxiety and stress metrics.
- **Live Stream Mode:** A Server-Sent Events (SSE) endpoint that simulates live, wearable biometric data streaming directly into the dashboard.
- **Premium UI/UX:** Built with a modern, glassmorphic "bento box" CSS grid, micro-animations via `anime.js`, and strict responsive design.

---

## ðŸ› ï¸ Technology Stack

**Frontend:**
- HTML5 / Vanilla CSS (CSS Grid, Flexbox, Custom Variables)
- Vanilla JavaScript (ES6 Modules)
- [Three.js](https://threejs.org/) (WebGL Neural Network Background)
- [Anime.js](https://animejs.com/) (Complex staggered animations and SVG morphing)

**Backend:**
- [Python 3.10+](https://www.python.org/)
- [FastAPI](https://fastapi.tiangolo.com/) (High-performance async API and static file serving)
- [Scikit-learn](https://scikit-learn.org/) & [Pandas](https://pandas.pydata.org/) (Machine Learning inference)
- [Uvicorn](https://www.uvicorn.org/) (ASGI Server)

---

## ðŸš€ Running Locally

To run the project on your own machine, follow these steps:

### 1. Clone the repository
```bash
git clone https://github.com/your-username/-NEO-PULSE.git
cd -NEO-PULSE
```

### 2. Install Python Dependencies
Make sure you have Python installed, then run:
```bash
pip install -r requirements.txt
```

### 3. Build the Frontend
Run the build script to compile the HTML partials (works with Python or Node.js):
```bash
python tools/build.py
# or: node tools/build.js
```

### 4. Start the Server
Run the FastAPI backend using Uvicorn:
```bash
uvicorn backend.main:app --reload
```

### 5. View the App
Open your browser and navigate to:
ðŸ‘‰ **[http://127.0.0.1:8000/dashboard.html](http://127.0.0.1:8000/dashboard.html)**

---

## ðŸŒ Deployment (Render)

This project includes a [render.yaml](render.yaml) Blueprint and `.python-version` (`3.12`) for one-click deployment on **Render.com**.

### Option A: Blueprint (Recommended)
1. In Render, select **New + → Blueprint** and connect this GitHub repository.
2. Render will read `render.yaml` automatically (`python tools/build.py && pip install -r requirements.txt`, Uvicorn start command, and `/health` health check).

### Option B: Manual Web Service
1. Create a new **Web Service** on Render (Runtime: **Python 3**) and connect this GitHub repository.
2. Set the **Build Command** to:
   ```bash
   python tools/build.py && pip install -r requirements.txt
   ```
3. Set the **Start Command** to:
   ```bash
   uvicorn backend.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"
   ```
4. Set **Health Check Path** to `/health` (and optionally set `NEURO_PULSE_CORS_ORIGINS` to your production URL).
5. Deploy! Your app will automatically serve the frontend and the AI backend from the same URL.

---

## ðŸ“‚ Project Structure

```
NEO-PULSE/
â”œâ”€â”€ backend/
â”‚   â”œâ”€â”€ models/              # Pickled SVM models and scalers
â”‚   â”œâ”€â”€ main.py              # FastAPI server, endpoints, and ML inference
â”œâ”€â”€ frontend/
â”‚   â”œâ”€â”€ css/                 # Stylesheets (index.css, landing.css)
â”‚   â”œâ”€â”€ js/                  # Modular JavaScript (app.js, mascot.js, three-scene.js)
â”‚   â”œâ”€â”€ index.html           # Landing page
â”‚   â”œâ”€â”€ dashboard.html       # Main interactive app
â”‚   â”œâ”€â”€ science.html         # Technical breakdown of the models
â”œâ”€â”€ tools/
â”‚   â””â”€â”€ build.py / build.js  # Build scripts to compile HTML partials
â”œâ”€â”€ requirements.txt         # Python dependencies
â””â”€â”€ README.md                # Project documentation
```

---
*Built with â¤ï¸ for the future of mental health technology.*

