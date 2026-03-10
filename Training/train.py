import os
import joblib
import mlflow
import mlflow.sklearn

from dotenv import load_dotenv
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.metrics import roc_auc_score, accuracy_score, f1_score
from xgboost import XGBClassifier

from training.config import AppConfig
from training.data import load_raw_data, basic_cleaning
from training.features import build_feature_bundle

def main():
    load_dotenv()
    cfg = AppConfig()

    tracking_uri = os.getenv("MLFLOW_TRACKING_URI", "http://localhost:5000")
    exp_name = os.getenv("MLFLOW_EXPERIMENT_NAME", cfg.mlflow_experiment_name)
    model_out = os.getenv("MODEL_OUTPUT_PATH", cfg.model_output_path)

    mlflow.set_tracking_uri(tracking_uri)
    mlflow.set_experiment(exp_name)

    df = load_raw_data(cfg)
    df = basic_cleaning(df, cfg)

    bundle = build_feature_bundle(df, cfg)

    X_train, X_test, y_train, y_test = train_test_split(
        bundle.X, bundle.y, test_size=0.2, random_state=42, stratify=bundle.y
    )

    # Model: strong baseline for tabular
    model = XGBClassifier(
        n_estimators=350,
        max_depth=4,
        learning_rate=0.05,
        subsample=0.9,
        colsample_bytree=0.9,
        reg_lambda=1.0,
        random_state=42,
        eval_metric="logloss",
    )

    pipeline = Pipeline(steps=[
        ("preprocess", bundle.preprocessor),
        ("model", model),
    ])

    with mlflow.start_run(run_name="xgb_churn_pipeline"):
        pipeline.fit(X_train, y_train)

        proba = pipeline.predict_proba(X_test)[:, 1]
        pred = (proba >= 0.5).astype(int)

        auc = roc_auc_score(y_test, proba)
        acc = accuracy_score(y_test, pred)
        f1 = f1_score(y_test, pred)

        mlflow.log_params({
            "model_type": "XGBClassifier",
            "n_estimators": model.get_params()["n_estimators"],
            "max_depth": model.get_params()["max_depth"],
            "learning_rate": model.get_params()["learning_rate"],
        })
        mlflow.log_metrics({"roc_auc": auc, "accuracy": acc, "f1": f1})

        # Log model to MLflow
        mlflow.sklearn.log_model(pipeline, artifact_path="model")

        # Save locally for API serving
        os.makedirs(os.path.dirname(model_out), exist_ok=True)
        joblib.dump(pipeline, model_out)

        print("Training complete.")
        print(f"ROC-AUC: {auc:.4f} | ACC: {acc:.4f} | F1: {f1:.4f}")
        print(f"Saved model to: {model_out}")

if __name__ == "__main__":
    main()