import pandas as pd
from Training.config import AppConfig

def load_raw_data(cfg: AppConfig) -> pd.DataFrame:
    df = pd.read_csv(cfg.raw_csv_path)
    return df

def basic_cleaning(df: pd.DataFrame, cfg: AppConfig) -> pd.DataFrame:
    # Drop ID-like columns if present
    for c in cfg.drop_cols:
        if c in df.columns:
            df = df.drop(columns=[c])

    # Common issue: TotalCharges sometimes loads as object with spaces
    if "TotalCharges" in df.columns:
        df["TotalCharges"] = pd.to_numeric(df["TotalCharges"], errors="coerce")

    # Drop rows with missing target or severe missingness
    df = df.dropna(subset=[cfg.target_col])
    return df