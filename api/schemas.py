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