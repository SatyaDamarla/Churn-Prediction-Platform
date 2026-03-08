from dataclasses import dataclass

@dataclass(frozen=True)
class AppConfig:
    # Data
    raw_csv_path: str = "data/raw/customer_churn_data.csv"
    target_col: str = "Churn"  # Expected values: Yes/No

    # Identifiers / columns you typically don't want as predictive features
    drop_cols: tuple[str, ...] = ("customerID", "CustomerID")

    # MLflow
    mlflow_experiment_name: str = "churn-platform"

    # Model artifact output
    model_output_path: str = "models/model.pkl"