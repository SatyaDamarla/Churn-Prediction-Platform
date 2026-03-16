import os
from datetime import datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import shap
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from api.database import get_stats, get_history, init_db, log_prediction
from api.drift import compute_drift
from api.schemas import ChurnRequest, ChurnResponse, ExplainResponse, HistoryResponse, StatsResponse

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
_explainer = None


@app.on_event("startup")
def load_model() -> None:
    global _model, _explainer
    if not os.path.exists(MODEL_PATH):
        raise RuntimeError(
            f"Model not found at '{MODEL_PATH}'. Train the model first:\n"
            f"python -m training.train"
        )
    _model = joblib.load(MODEL_PATH)

    # Initialize SQLite database
    init_db()

    # Pre-build SHAP explainer at startup for faster inference
    try:
        xgb_model = _model.named_steps["model"]
        _explainer = shap.TreeExplainer(xgb_model)
    except Exception as e:
        print(f"Warning: Could not build SHAP explainer at startup: {e}")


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

    log_prediction(req.model_dump(), proba, label, threshold)

    return ChurnResponse(
        churn_probability=proba,
        churn_label=label,
        threshold=threshold
    )


@app.post("/api/drift")
def drift(req: ChurnRequest):
    """Check if input features have drifted from training distribution."""
    return compute_drift(req.model_dump())


@app.post("/api/explain", response_model=ExplainResponse)
def explain(req: ChurnRequest):
    if _model is None or _explainer is None:
        raise HTTPException(status_code=503, detail="Model or explainer is not loaded")

    X = pd.DataFrame([req.model_dump()])

    try:
        preprocessor = _model.named_steps["preprocess"]
        X_transformed = preprocessor.transform(X)

        # Get feature names after preprocessing
        num_features = list(preprocessor.transformers_[0][2])
        cat_encoder = preprocessor.transformers_[1][1].named_steps["onehot"]
        cat_features = cat_encoder.get_feature_names_out(
            preprocessor.transformers_[1][2]
        ).tolist()
        all_features = num_features + cat_features

        # Compute SHAP values
        shap_vals = _explainer.shap_values(X_transformed)
        if hasattr(X_transformed, "toarray"):
            X_transformed = X_transformed.toarray()

        shap_array = shap_vals[0] if np.array(shap_vals).ndim > 1 else shap_vals

        # Categorical original feature names for grouping
        categorical_originals = {"Gender", "ContractType", "InternetService", "TechSupport"}

        # Aggregate one-hot encoded SHAP values back to original feature names
        feature_shap: dict[str, float] = {}
        for feat, val in zip(all_features, shap_array):
            parts = feat.split("_")
            original = parts[0] if parts[0] in categorical_originals else feat
            feature_shap[original] = feature_shap.get(original, 0.0) + float(val)

        base_value = float(_explainer.expected_value)
        prediction = float(_model.predict_proba(X)[:, 1][0])

        return ExplainResponse(
            shap_values=feature_shap,
            base_value=base_value,
            prediction=prediction,
        )

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Explanation failed: {str(exc)}"
        ) from exc


@app.get("/api/history", response_model=HistoryResponse)
def history(limit: int = Query(default=50, ge=1, le=200)):
    records = get_history(limit)
    return HistoryResponse(predictions=records, total=len(records))


@app.get("/api/stats", response_model=StatsResponse)
def stats():
    return get_stats()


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