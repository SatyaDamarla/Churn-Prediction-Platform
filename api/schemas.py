from pydantic import BaseModel, Field


class ChurnRequest(BaseModel):
    Age: int = Field(ge=0)
    Gender: str
    Tenure: int = Field(ge=0)
    MonthlyCharges: float = Field(ge=0)
    ContractType: str
    InternetService: str
    TotalCharges: float = Field(ge=0)
    TechSupport: str


class ChurnResponse(BaseModel):
    churn_probability: float
    churn_label: int
    threshold: float


class ExplainResponse(BaseModel):
    shap_values: dict[str, float]
    base_value: float
    prediction: float


class PredictionRecord(BaseModel):
    id: int
    timestamp: str
    age: int | None
    gender: str | None
    tenure: int | None
    monthly_charges: float | None
    contract_type: str | None
    internet_service: str | None
    total_charges: float | None
    tech_support: str | None
    churn_probability: float
    churn_label: int
    threshold: float


class HistoryResponse(BaseModel):
    predictions: list[PredictionRecord]
    total: int


class StatsResponse(BaseModel):
    total: int
    total_churn: int
    avg_probability: float | None
    avg_churn_prob: float | None
    avg_stay_prob: float | None