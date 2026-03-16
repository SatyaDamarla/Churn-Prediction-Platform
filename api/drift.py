"""
Drift detection using Z-score based statistical drift.
Baselines are derived from training data distributions.
"""

# Training data baselines (from training data describe())
FEATURE_BASELINES = {
    "Age": {"mean": 44.674, "std": 9.798, "min": 12, "max": 83},
    "Tenure": {"mean": 18.973, "std": 18.893, "min": 0, "max": 122},
    "MonthlyCharges": {"mean": 74.391, "std": 25.712, "min": 30, "max": 119.96},
    "TotalCharges": {"mean": 1404.364, "std": 1571.755, "min": 0, "max": 12416.25},
}

# Z-score threshold — values beyond this are flagged as drifted
DRIFT_THRESHOLD = 3.0


def compute_drift(inputs: dict) -> dict:
    """
    Compute drift scores for numeric features.
    Returns per-feature z-scores and a drift flag.
    """
    drift_scores = {}
    drifted_features = []

    for feature, baseline in FEATURE_BASELINES.items():
        value = inputs.get(feature)
        if value is None:
            continue

        mean = baseline["mean"]
        std = baseline["std"]

        # Z-score: how many standard deviations from training mean
        z_score = abs((value - mean) / std) if std > 0 else 0.0

        is_drifted = z_score > DRIFT_THRESHOLD
        out_of_range = value < baseline["min"] or value > baseline["max"]

        drift_scores[feature] = {
            "value": value,
            "training_mean": mean,
            "training_std": std,
            "z_score": round(z_score, 3),
            "is_drifted": is_drifted or out_of_range,
            "status": "drifted" if (is_drifted or out_of_range) else "normal",
        }

        if is_drifted or out_of_range:
            drifted_features.append(feature)

    overall_drift = len(drifted_features) > 0

    return {
        "overall_drift": overall_drift,
        "drifted_features": drifted_features,
        "drift_score": round(
            sum(v["z_score"] for v in drift_scores.values()) / len(drift_scores)
            if drift_scores else 0.0, 3
        ),
        "feature_scores": drift_scores,
    }