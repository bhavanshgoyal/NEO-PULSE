# Neuro-Pulse

AI-driven student stress monitoring: 15 psychological/academic metrics go through a scaler → PCA → SVM pipeline and come back as a stress classification, visualized as a dashboard of reactive "organ" mascots and a companion character.

A full audit of current issues and a phased redesign plan (visual system + technical fixes) lives in **[REDESIGN_PLAN.md](REDESIGN_PLAN.md)**.

## Structure

```
backend/            FastAPI app (backend/main.py) — /predict, /stream, /health
frontend/            Static multi-page site source — index, dashboard, science, presenter
frontend/partials/   Shared HTML fragments (e.g. nav.html) — build-time only, not served directly
dist/                Built frontend (generated — gitignored). This is what the backend actually serves.
tools/build.js        The build step. No dependencies. See "Frontend build" below.
neuro_pulse_*.pkl    Canonical trained model files (scaler, PCA, SVM) — loaded by backend/main.py
archive/             Old training notebooks + a superseded, unused model — kept for reference only
tools/visual-check/  Ad-hoc Playwright/Node scripts used for visual QA during development
```

## Running it

**Requirements**: Python **3.13**. Python 3.14 does not yet have prebuilt wheels for `scikit-learn`/`numpy` at the pinned versions below — installing on 3.14 will fail trying to build them from source. Use 3.13 until that changes.

```bash
py -3.13 -m venv .venv
.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
node tools/build.js
.venv/Scripts/python.exe -m uvicorn backend.main:app --reload
```

### Frontend build

`frontend/` is the source you edit. Pages that share the nav (`index.html`, `science.html`) reference it with `<!-- @include nav -->`, resolved against `frontend/partials/nav.html` at build time — that's what `tools/build.js` does, copying everything into `dist/`, which is what the backend actually serves.

```bash
node tools/build.js          # one-off build
node tools/build.js --watch  # rebuild automatically on every save, while you're actively editing frontend/
```

(`npm run build` / `npm run watch` work the same way — `package.json` just wraps the same script.)

If `dist/` doesn't exist yet, the backend falls back to serving `frontend/` directly with a `[WARN]` in its log — good enough to poke around, but `<!-- @include -->` markers won't be resolved, so run the build at least once.

Once it's running, open:

- `http://127.0.0.1:8000/` — landing page
- `http://127.0.0.1:8000/dashboard.html` — the app
- `http://127.0.0.1:8000/science.html` — how the model works
- `http://127.0.0.1:8000/presenter.html` — interactive explainer

## Models

Only three files are canonical and actually loaded (`backend/main.py`): `neuro_pulse_scaler.pkl`, `neuro_pulse_pca.pkl`, `neuro_pulse_svm_model.pkl`. `archive/models/multi_objective_model.joblib` is from an earlier training pass and is not used anywhere — kept only for reference.

## Live data

The dashboard's "Live Stream" button hits `/stream` (Server-Sent Events), which **fabricates random synthetic vitals** every 2 seconds for demo purposes — it is not real wearable telemetry.
