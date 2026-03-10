Customer Churn Prediction Platform

An end-to-end machine learning application that predicts customer churn using a trained model and exposes predictions through a production-style API and web dashboard.

The system combines ML training, model serving, and a frontend UI into a single deployable application.

🔗 Live Demo: https://churn-prediction-platform.onrender.com

Overview

Customer churn prediction helps businesses identify users likely to stop using a service so they can take proactive retention actions.

This project demonstrates a complete ML engineering workflow:

Data preprocessing and feature engineering

Machine learning model training

REST API for inference

Interactive dashboard for predictions

Containerized deployment

The application is deployed as one service where FastAPI serves both the ML API and the React frontend.

Architecture
Browser
   ↓
FastAPI Service
   ├── /api/predict
   ├── /api/health
   ├── /api/model-info
   └── serves React frontend

The trained model is packaged into a Scikit-learn pipeline to ensure consistent preprocessing between training and inference.

Tech Stack
##Backend
Python
FastAPI
Scikit-learn
Pandas
Joblib

##Frontend
React
Vite

##ML Pipeline
Feature engineering
Model training
Pipeline packaging

##Deployment
Docker
Render

##Project Structure
Churn-Platform
│
├── api
│   ├── main.py
│   └── schemas.py
│
├── src
│   ├── config.py
│   ├── data.py
│   ├── features.py
│   ├── train.py
│   └── evaluate.py
│
├── models
│   └── model.pkl
│
├── data
│   └── raw
│
├── frontend
│   ├── src
│   ├── public
│   ├── package.json
│   └── vite.config.js
│
├── Dockerfile
├── requirements.txt
└── README.md
Local Setup

Create and activate a virtual environment.

Windows
python -m venv .venv
.venv\Scripts\activate

Install dependencies.

pip install -r requirements.txt

Install frontend dependencies.

cd frontend
npm install
cd ..
Train the Model
python -m src.train

This generates:

models/model.pkl
Run the Application

Build the frontend.

cd frontend
npm run build
cd ..

Start the backend.

python -m uvicorn api.main:app --reload --port 8000

Open in browser:

http://127.0.0.1:8000
API Endpoints
Health Check
GET /api/health

Response

{
  "status": "ok",
  "model_loaded": true
}
Predict Churn
POST /api/predict

Example request:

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

Example response:

{
  "churn_probability": 0.15,
  "churn_label": 0,
  "threshold": 0.5
}
Deployment

The application is deployed as a single Docker web service.

Deployment Steps

Push the repository to GitHub

Create a new Web Service on Render

Connect your repository

Render detects the Dockerfile

Deploy the service

Once deployed, the application runs from a single public URL.

Example Dashboard

<img width="1919" height="882" alt="image" src="https://github.com/user-attachments/assets/6e6bd7fb-d1c6-4320-ba65-96c1dd79161e" />



Future Improvements

Potential extensions to evolve this into a production ML platform:

prediction logging

model explainability using SHAP

drift monitoring

CI/CD pipeline

experiment tracking

database-backed prediction history

Why This Project Matters

This project demonstrates core ML engineering skills:

building reproducible ML pipelines

deploying models via APIs

integrating ML with web applications

containerized cloud deployment

It reflects a realistic production ML system architecture rather than a notebook-only model.

Author

Satya Sri Dileep Kumar
AI / ML Engineer
