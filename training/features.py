from dataclasses import dataclass
from typing import List, Tuple

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from training.config import AppConfig

@dataclass(frozen=True)
class FeatureBundle:
    X: pd.DataFrame
    y: pd.Series
    preprocessor: ColumnTransformer

def build_feature_bundle(df: pd.DataFrame, cfg: AppConfig) -> FeatureBundle:
    if cfg.target_col not in df.columns:
        raise ValueError(f"Target column '{cfg.target_col}' not found in dataset columns.")

    # Convert target to binary 0/1 (Yes -> 1, No -> 0)
    y = df[cfg.target_col].map({"Yes": 1, "No": 0})
    if y.isna().any():
        raise ValueError("Target column has values other than Yes/No. Please normalize the target values.")

    X = df.drop(columns=[cfg.target_col])

    # Identify categorical vs numeric columns
    categorical_cols: List[str] = [c for c in X.columns if X[c].dtype == "object"]
    numeric_cols: List[str] = [c for c in X.columns if c not in categorical_cols]

    # Preprocessing pipelines
    numeric_transformer = Pipeline(
        steps=[
            ("scaler", StandardScaler(with_mean=False))  # safe for sparse + mixed setups
        ]
    )

    categorical_transformer = Pipeline(
        steps=[
            ("onehot", OneHotEncoder(handle_unknown="ignore"))
        ]
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", numeric_transformer, numeric_cols),
            ("cat", categorical_transformer, categorical_cols),
        ],
        remainder="drop",
        sparse_threshold=0.3
    )

    return FeatureBundle(X=X, y=y, preprocessor=preprocessor)