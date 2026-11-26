import asyncio
import json
import random
import os
import warnings
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import joblib
import pandas as pd
from sse_starlette.sse import EventSourceResponse

# Ignore InconsistentVersionWarning for scikit-learn
warnings.filterwarnings("ignore", category=UserWarning)

app = FastAPI(title="Neuro-Pulse AI Backend", version="2.0.0")

# CORS: wildcard is fine for local development, but must be locked down to
# explicit origins before any real deployment. Set NEURO_PULSE_CORS_ORIGINS
# to a comma-separated list (e.g. "https://neuro-pulse.app,https://www.neuro-pulse.app")
# to override the default.
_cors_env = os.environ.get("NEURO_PULSE_CORS_ORIGINS", "*")
CORS_ORIGINS = ["*"] if _cors_env == "*" else [o.strip() for o in _cors_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=CORS_ORIGINS != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load the models. MODEL_DIR defaults to backend/models/, but can be
# overridden explicitly via NEURO_PULSE_MODEL_DIR so this doesn't silently
# depend on the process's working directory.
MODEL_DIR = os.environ.get(
    "NEURO_PULSE_MODEL_DIR",
    os.path.abspath(os.path.join(os.path.dirname(__file__), "models")),
)
model_load_error = None
try:
    scaler = joblib.load(os.path.join(MODEL_DIR, "neuro_pulse_scaler.pkl"))
    pca = joblib.load(os.path.join(MODEL_DIR, "neuro_pulse_pca.pkl"))
    svm_model = joblib.load(os.path.join(MODEL_DIR, "neuro_pulse_svm_model.pkl"))
    print(f"[OK] SVM Pipeline loaded successfully from {MODEL_DIR}")
    models_loaded = True
except Exception as e:
    model_load_error = str(e)
    print(f"[ERROR] Could not load trained models from {MODEL_DIR}: {e}")
    print("[ERROR] Falling back to a heuristic (untrained) prediction. "
          "Every /predict and /stream response will report model_source='fallback'.")
    models_loaded = False
    scaler, pca, svm_model = None, None, None


class ProfileData(BaseModel):
    # Bounds mirror the slider min/max in frontend/dashboard.html exactly —
    # keep the two in sync if either changes.
    anxiety_level: float = Field(default=10, ge=0, le=21)
    self_esteem: float = Field(default=15, ge=0, le=30)
    depression: float = Field(default=10, ge=0, le=27)
    headache: float = Field(default=2, ge=0, le=5)
    blood_pressure: float = Field(default=2, ge=1, le=3)
    sleep_quality: float = Field(default=3, ge=0, le=5)
    safety: float = Field(default=3, ge=0, le=5)
    basic_needs: float = Field(default=3, ge=0, le=5)
    academic_performance: float = Field(default=3, ge=0, le=5)
    teacher_student_relationship: float = Field(default=3, ge=0, le=5)
    future_career_concerns: float = Field(default=3, ge=0, le=5)
    social_support: float = Field(default=2, ge=0, le=3)
    extracurricular_activities: float = Field(default=2, ge=0, le=5)
    bullying: float = Field(default=0, ge=0, le=5)
    academic_pressure_ratio: float = Field(default=2.5, ge=0, le=5)


def predict_stress(data: ProfileData):
    if not models_loaded:
        # Fallback heuristic — only used if the trained models failed to load.
        base_stress = (data.anxiety_level + data.depression) / 48
        pred_class = 2 if base_stress > 0.6 else (1 if base_stress > 0.3 else 0)
        model_source = "fallback"
    else:
        # Prepare input dataframe in exact feature order
        input_df = pd.DataFrame([{
            'anxiety_level': data.anxiety_level,
            'self_esteem': data.self_esteem,
            'depression': data.depression,
            'headache': data.headache,
            'blood_pressure': data.blood_pressure,
            'sleep_quality': data.sleep_quality,
            'safety': data.safety,
            'basic_needs': data.basic_needs,
            'academic_performance': data.academic_performance,
            'teacher_student_relationship': data.teacher_student_relationship,
            'future_career_concerns': data.future_career_concerns,
            'social_support': data.social_support,
            'extracurricular_activities': data.extracurricular_activities,
            'bullying': data.bullying,
            'academic_pressure_ratio': data.academic_pressure_ratio
        }])

        # Preprocessing & Prediction Pipeline. Pydantic's ge=/le= bounds on
        # ProfileData rule out most bad input, but a defensive wrapper here
        # means a runtime inference error returns a clean response instead
        # of a raw 500/worker crash.
        try:
            scaled = scaler.transform(input_df)
            pca_data = pca.transform(scaled)
            pred_class = int(svm_model.predict(pca_data)[0])
        except Exception as e:
            print(f"[ERROR] Inference failed: {e}")
            raise HTTPException(status_code=503, detail="Prediction pipeline failed to process this input.")
        model_source = "trained"

    # Map class (0, 1, 2) to UI stress value (0.2, 1.0, 1.8)
    # UI uses: <0.5 -> Happy, <1.5 -> Moderate, else -> Sad
    stress_val = 0.2 if pred_class == 0 else (1.0 if pred_class == 1 else 1.8)

    # Simulate the other UI bars based on the predicted class to keep UI rich
    sleep_hours = (2 - pred_class) * 2 + 5.5 + random.uniform(-0.5, 0.5)
    screen_time = pred_class * 2.5 + 4.0 + random.uniform(-0.5, 0.5)

    return {
        "sleep_stress_ratio": round(sleep_hours / (stress_val + 0.1), 2),
        "sleep_hours": round(max(0, sleep_hours), 1),
        "screen_time_hours": round(max(0, screen_time), 1),
        "stress_level": round(stress_val, 2),
        # "trained" = real scaler/PCA/SVM pipeline; "fallback" = models failed
        # to load and this is a rough heuristic guess. The UI should visibly
        # flag "fallback" responses rather than presenting them as real.
        "model_source": model_source,
    }


@app.post("/predict")
async def get_prediction(data: ProfileData):
    return predict_stress(data)


@app.api_route("/health", methods=["GET", "HEAD"])
async def health_check():
    return {
        "status": "ok",
        "models_loaded": models_loaded,
        "model_dir": MODEL_DIR,
        "model_load_error": model_load_error,
    }


# SSE endpoint for simulating live wearable data. This is entirely synthetic —
# it is NOT real wearable telemetry — every payload is marked "simulated": true
# so the frontend can (and should) label it honestly rather than implying it's live.
async def event_generator(request: Request):
    base = ProfileData()
    try:
        while True:
            if await request.is_disconnected():
                break

            # Randomize a bit
            data = ProfileData(
                anxiety_level=max(0, min(21, base.anxiety_level + random.uniform(-2, 2))),
                self_esteem=max(0, min(30, base.self_esteem + random.uniform(-2, 2))),
                depression=max(0, min(27, base.depression + random.uniform(-2, 2))),
                headache=max(0, min(5, base.headache + random.uniform(-0.5, 0.5))),
                blood_pressure=max(1, min(3, base.blood_pressure + random.uniform(-0.5, 0.5))),
                sleep_quality=max(0, min(5, base.sleep_quality + random.uniform(-0.5, 0.5))),
                safety=base.safety,
                basic_needs=base.basic_needs,
                academic_performance=max(0, min(5, base.academic_performance + random.uniform(-0.5, 0.5))),
                teacher_student_relationship=base.teacher_student_relationship,
                future_career_concerns=base.future_career_concerns,
                social_support=base.social_support,
                extracurricular_activities=base.extracurricular_activities,
                bullying=base.bullying,
                academic_pressure_ratio=max(0, min(5, base.academic_pressure_ratio + random.uniform(-0.5, 0.5)))
            )

            preds = predict_stress(data)

            payload = {
                "vitals": data.model_dump(),
                "predictions": preds,
                "simulated": True,
            }

            yield {
                "event": "message",
                "data": json.dumps(payload)
            }
            await asyncio.sleep(2)
    except asyncio.CancelledError:
        raise


@app.get("/stream")
async def stream_data(request: Request):
    return EventSourceResponse(event_generator(request))


# Serve the built frontend (frontend/ -> dist/ via `python tools/build.py` or `npm run build`).
# Falls back to serving frontend/ directly if dist/ hasn't been built yet, so a fresh
# checkout still runs — but nav includes won't be resolved until you run the build.
_repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
_dist_dir = os.path.join(_repo_root, "dist")
_static_dir = _dist_dir if os.path.isdir(_dist_dir) else os.path.join(_repo_root, "frontend")
if _static_dir is not _dist_dir:
    print("[WARN] dist/ not found — serving frontend/ directly. "
          "Run `python tools/build.py` (or `npm run build`) to resolve <!-- @include --> partials.")
app.mount("/", StaticFiles(directory=_static_dir, html=True), name="frontend")
