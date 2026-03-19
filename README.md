# Customer Churn Prediction Platform

An end-to-end machine learning application that predicts customer churn, explains model decisions with SHAP, logs predictions to a cloud database, and detects data drift in real time.

The system combines ML training, model serving, and a React dashboard into a single deployable Docker application.

🔗 **Live Demo:** http://churn-platform-env.eba-nimdmefu.us-west-2.elasticbeanstalk.com/

---

## Overview

Customer churn prediction helps businesses identify users likely to stop using a service so they can take proactive retention actions.

This project demonstrates a complete ML engineering workflow:

- Data preprocessing and feature engineering
- XGBoost model training with Scikit-learn pipelines
- REST API for real-time inference
- SHAP-based model explainability
- Prediction logging to PostgreSQL (Supabase)
- Statistical data drift detection
- Interactive React dashboard
- Containerized deployment on AWS Elastic Beanstalk
- Automated CI/CD with GitHub Actions

---

## Architecture

| Layer | Details |
|---|---|
| Frontend | React + Vite, served by FastAPI |
| API | FastAPI on Docker, AWS Elastic Beanstalk |
| ML | XGBoost + Scikit-learn pipeline |
| Explainability | SHAP TreeExplainer |
| Database | PostgreSQL on Supabase |
| Drift Detection | Z-score against training baselines |
| CI/CD | GitHub Actions → AWS Elastic Beanstalk |

---

## Features

### Churn Prediction
Predicts whether a customer will churn based on demographics, contract details, and usage patterns. Returns a probability score and risk label.

### SHAP Explainability
After every prediction, a SHAP waterfall chart shows which features pushed the score toward or away from churn. One-hot encoded categorical features are grouped back to their original names for readability.

### Prediction Logging
Every prediction is persisted to a PostgreSQL database on Supabase. History is available across sessions via the History tab and the `/api/history` endpoint.

### Data Drift Detection
Incoming feature values are compared against training data distributions using Z-scores. A warning banner appears in the dashboard when any feature falls outside the expected range (Z > 3.0), alerting users that model confidence may be reduced.

### Live Stats Dashboard
A stats bar at the top of the dashboard shows total predictions, churn count, churn rate, and average probability — updated after every prediction.

### CI/CD Pipeline
Every push to `main` automatically builds the React frontend, packages the app, and deploys to AWS Elastic Beanstalk via GitHub Actions.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python, FastAPI, Uvicorn |
| ML | XGBoost, Scikit-learn, SHAP |
| Data | Pandas, NumPy |
| Database | PostgreSQL via Supabase |
| Frontend | React, Vite |
| Deployment | Docker, AWS Elastic Beanstalk |
| CI/CD | GitHub Actions |
| Config | python-dotenv, Pydantic |

---

## Project Structure

```
Churn-Platform/
│
├── .github/
│   └── workflows/
│       └── deploy.yml       — GitHub Actions CI/CD pipeline
│
├── api/
│   ├── main.py              — FastAPI app, routes, startup
│   ├── schemas.py           — Pydantic request/response models
│   ├── database.py          — PostgreSQL connection and queries
│   └── drift.py             — Drift detection logic
│
├── training/
│   ├── config.py            — App configuration dataclass
│   ├── data.py              — Data loading and cleaning
│   ├── features.py          — Feature engineering pipeline
│   └── train.py             — Model training script
│
├── models/
│   └── model.pkl            — Trained Scikit-learn pipeline
│
├── data/
│   └── raw/                 — Raw CSV training data
│
├── frontend/
│   ├── src/
│   │   └── App.jsx          — React dashboard
│   ├── package.json
│   └── vite.config.js
│
├── Dockerfile
├── requirements.txt
├── .env.example
└── README.md
```

---

## API Endpoints

### Health Check
```
GET /api/health
```
```json
{ "status": "ok", "model_loaded": true }
```

### Predict Churn
```
POST /api/predict
```
**Request:**
```json
{
  "Age": 35,
  "Gender": "Male",
  "Tenure": 12,
  "MonthlyCharges": 75.5,
  "ContractType": "Month-to-month",
  "InternetService": "Fiber optic",
  "TotalCharges": 906,
  "TechSupport": "Yes"
}
```
**Response:**
```json
{
  "churn_probability": 0.42,
  "churn_label": 0,
  "threshold": 0.5
}
```

### SHAP Explanation
```
POST /api/explain
```
**Response:**
```json
{
  "shap_values": {
    "Tenure": -0.312,
    "ContractType": -0.198,
    "MonthlyCharges": 0.143
  },
  "base_value": 0.287,
  "prediction": 0.42
}
```

### Drift Detection
```
POST /api/drift
```
**Response:**
```json
{
  "overall_drift": false,
  "drifted_features": [],
  "drift_score": 0.841,
  "feature_scores": {
    "Age": { "z_score": 0.95, "status": "normal" }
  }
}
```

### Prediction History
```
GET /api/history?limit=50
```

### Aggregate Stats
```
GET /api/stats
```

---

## Local Setup

### 1. Clone the repository
```bash
git clone https://github.com/SatyaDamarla/churn-prediction-platform.git
cd churn-prediction-platform
```

### 2. Create and activate virtual environment
```bash
# Windows
python -m venv .venv
.venv\Scripts\activate

# macOS/Linux
python -m venv .venv
source .venv/bin/activate
```

### 3. Install dependencies
```bash
pip install -r requirements.txt
```

### 4. Install frontend dependencies
```bash
cd frontend
npm install
cd ..
```

### 5. Configure environment variables
```bash
copy .env.example .env
```
Edit `.env` and add your values:
```env
MODEL_OUTPUT_PATH=models/model.pkl
DATABASE_URL=postgresql://postgres:PASSWORD@db.xxxx.supabase.co:5432/postgres
```

### 6. Train the model
```bash
python -m training.train
```
This generates `models/model.pkl`.

### 7. Build frontend and run
```bash
cd frontend
npm run build
cd ..
python -m uvicorn api.main:app --reload --port 8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000)

---

## Deployment

The application runs as a single Docker service on AWS Elastic Beanstalk.

### Prerequisites
- AWS CLI configured
- EB CLI installed (`pip install awsebcli`)
- Docker Desktop running

### Manual Deploy
```bash
# Initialize Elastic Beanstalk (first time only)
eb init

# Create environment
eb create churn-platform-env --single --instance-type t3.micro

# Deploy updates
eb deploy

# Open in browser
eb open
```

### Environment Variables on EB
Set these in the EB console under **Configuration → Software → Environment properties**:
```
MODEL_OUTPUT_PATH = models/model.pkl
DATABASE_URL      = your-supabase-connection-string
```

---

## CI/CD

Every push to `main` automatically:

1. Builds the React frontend
2. Installs the EB CLI
3. Configures AWS credentials from GitHub Secrets
4. Creates the EB environment if it doesn't exist
5. Deploys to Elastic Beanstalk

### GitHub Secrets Required

| Secret | Description |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS IAM access key |
| `AWS_SECRET_ACCESS_KEY` | AWS IAM secret key |
| `DATABASE_URL` | Supabase PostgreSQL connection string |

---

## Dashboard Preview

<img width="1912" height="836" alt="image" src="https://github.com/user-attachments/assets/a9181209-e040-4526-9948-dd6575345f4c" />


---

## Future Improvements

- Model retraining pipeline triggered by drift alerts
- Authentication layer for the dashboard
- Batch prediction endpoint for bulk CSV uploads
- A/B testing framework for model versions
- Email/Slack alerts when drift is detected
- Experiment tracking with MLflow

---

## Author

**Satya Sri Dileep Kumar**
AI / ML Engineer
[GitHub](https://github.com/SatyaDamarla) · [LinkedIn](https://www.linkedin.com/in/satyasri-ai-ml-engineer/)
