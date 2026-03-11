import os
from datetime import datetime
from pathlib import Path

import joblib
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from api.schemas import ChurnRequest, ChurnResponse

load_dotenv()

START_TIME = datetime.utcnow()
MODEL_PATH = os.getenv("MODEL_OUTPUT_PATH", "models/model.pkl")

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST_DIR = BASE_DIR / "frontend" / "dist"

app = FastAPI(
    title="Customer Churn Prediction API",
    description="ML-powered churn prediction service with integrated frontend",
    version="1.0.0",
)

_model = None


@app.on_event("startup")
def load_model() -> None:
    global _model
    if not os.path.exists(MODEL_PATH):
        raise RuntimeError(
            f"Model not found at '{MODEL_PATH}'. Train the model first:\n"
            f"python -m training.train"
        )
    _model = joblib.load(MODEL_PATH)


@app.get("/api")
def root():
    return {"message": "Churn Prediction API is running"}


@app.get("/api/health")
def health():
    return {"status": "ok", "model_loaded": _model is not None}


@app.get("/api/metrics")
def metrics():
    uptime_seconds = (datetime.utcnow() - START_TIME).total_seconds()
    return {
        "service": "churn-api",
        "status": "ok",
        "uptime_seconds": uptime_seconds,
    }


@app.get("/api/model-info")
def model_info():
    return {
        "model_loaded": _model is not None,
        "model_path": os.path.abspath(MODEL_PATH),
        "model_type": type(_model).__name__,
    }


@app.post("/api/predict", response_model=ChurnResponse)
def predict(req: ChurnRequest):
    if _model is None:
        raise HTTPException(status_code=503, detail="Model is not loaded")

    X = pd.DataFrame([req.model_dump()])

    try:
        proba = float(_model.predict_proba(X)[:, 1][0])
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Prediction failed: {str(exc)}"
        ) from exc

    threshold = 0.5
    label = int(proba >= threshold)

    return ChurnResponse(
        churn_probability=proba,
        churn_label=label,
        threshold=threshold
    )


# Serve built React app
if FRONTEND_DIST_DIR.exists():
    assets_dir = FRONTEND_DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_react_app(full_path: str):
        requested_path = FRONTEND_DIST_DIR / full_path
        index_file = FRONTEND_DIST_DIR / "index.html"

        if full_path and requested_path.exists() and requested_path.is_file():
            return FileResponse(requested_path)

        return FileResponse(index_file)