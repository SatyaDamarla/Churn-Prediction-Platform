# Customer Churn Prediction Platform

An end-to-end machine learning application that predicts customer churn, explains model decisions with SHAP, logs predictions to a cloud database, and detects data drift in real time.

The system combines ML training, model serving, and a React dashboard into a single deployable Docker application.

🔗 **Live Demo:** *(add your EB URL here)*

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

---

## Architecture

```
Browser
   ↓
FastAPI Service (Docker on AWS Elastic Beanstalk)
   ├── POST /api/predict       — XGBoost churn inference
   ├── POST /api/explain       — SHAP feature importance
   ├── POST /api/drift         — Data drift detection
   ├── GET  /api/history       — Prediction history (Supabase)
   ├── GET  /api/stats         — Aggregate statistics
   ├── GET  /api/health        — Health check
   └── /*                      — Serves React frontend (Vite)
         ↓
   Supabase (PostgreSQL)
   └── predictions table
```

The trained model is packaged into a Scikit-learn pipeline to ensure consistent preprocessing between training and inference.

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
| Config | python-dotenv, Pydantic |

---

## Project Structure

```
Churn-Platform/
│
├── api/
│   ├── main.py          — FastAPI app, routes, startup
│   ├── schemas.py       — Pydantic request/response models
│   ├── database.py      — PostgreSQL connection and queries
│   └── drift.py         — Drift detection logic
│
├── training/
│   ├── config.py        — App configuration dataclass
│   ├── data.py          — Data loading and cleaning
│   ├── features.py      — Feature engineering pipeline
│   └── train.py         — Model training script
│
├── models/
│   └── model.pkl        — Trained Scikit-learn pipeline
│
├── data/
│   └── raw/             — Raw CSV training data
│
├── frontend/
│   ├── src/
│   │   └── App.jsx      — React dashboard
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
git clone https://github.com/your-username/churn-platform.git
cd churn-platform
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

### Deploy Steps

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

## Dashboard Preview

![Dashboard](https://github.com/user-attachments/assets/6e6bd7fb-d1c6-4320-ba65-96c1dd79161e)

---

## Future Improvements

- CI/CD pipeline with GitHub Actions for automated EB deployment
- Model retraining pipeline triggered by drift alerts
- Authentication layer for the dashboard
- Batch prediction endpoint for bulk CSV uploads
- A/B testing framework for model versions
- Email/Slack alerts when drift is detected

---

## Author

**Satya Sri Dileep Kumar**  
AI / ML Engineer  
[GitHub](https://github.com/your-username) · [LinkedIn](https://linkedin.com/in/your-profile)