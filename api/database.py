import os
from datetime import datetime
import psycopg2
import psycopg2.extras
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")


def get_connection():
    import socket
    # Force IPv4 to avoid IPv6 issues on EC2
    original_getaddrinfo = socket.getaddrinfo
    def getaddrinfo_ipv4_only(*args, **kwargs):
        results = original_getaddrinfo(*args, **kwargs)
        return [r for r in results if r[0] == socket.AF_INET]
    socket.getaddrinfo = getaddrinfo_ipv4_only
    try:
        conn = psycopg2.connect(DATABASE_URL)
    finally:
        socket.getaddrinfo = original_getaddrinfo
    return conn


def init_db() -> None:
    """Create predictions table if it doesn't exist."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                CREATE TABLE IF NOT EXISTS predictions (
                    id                  SERIAL PRIMARY KEY,
                    timestamp           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    age                 INTEGER,
                    gender              TEXT,
                    tenure              INTEGER,
                    monthly_charges     REAL,
                    contract_type       TEXT,
                    internet_service    TEXT,
                    total_charges       REAL,
                    tech_support        TEXT,
                    churn_probability   REAL,
                    churn_label         INTEGER,
                    threshold           REAL
                )
            """)
        conn.commit()


def log_prediction(inputs: dict, probability: float, label: int, threshold: float) -> int:
    """Insert a prediction record and return the new row id."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO predictions (
                    timestamp, age, gender, tenure, monthly_charges,
                    contract_type, internet_service, total_charges,
                    tech_support, churn_probability, churn_label, threshold
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id
            """, (
                datetime.utcnow(),
                inputs.get("Age"),
                inputs.get("Gender"),
                inputs.get("Tenure"),
                inputs.get("MonthlyCharges"),
                inputs.get("ContractType"),
                inputs.get("InternetService"),
                inputs.get("TotalCharges"),
                inputs.get("TechSupport"),
                probability,
                label,
                threshold,
            ))
            row_id = cur.fetchone()[0]
        conn.commit()
        return row_id


def get_history(limit: int = 50) -> list[dict]:
    """Fetch the most recent predictions."""
    with get_connection() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("""
                SELECT * FROM predictions
                ORDER BY id DESC
                LIMIT %s
            """, (limit,))
            rows = []
            for row in cur.fetchall():
                r = dict(row)
                if r.get("timestamp"):
                    r["timestamp"] = r["timestamp"].isoformat()
                rows.append(r)
            return rows


def get_stats() -> dict:
    """Aggregate stats across all logged predictions."""
    with get_connection() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("""
                SELECT
                    COUNT(*)                                        AS total,
                    COALESCE(SUM(churn_label), 0)                  AS total_churn,
                    ROUND(AVG(churn_probability)::numeric * 100, 1) AS avg_probability,
                    ROUND(AVG(CASE WHEN churn_label = 1
                        THEN churn_probability END)::numeric * 100, 1) AS avg_churn_prob,
                    ROUND(AVG(CASE WHEN churn_label = 0
                        THEN churn_probability END)::numeric * 100, 1) AS avg_stay_prob
                FROM predictions
            """)
            return dict(cur.fetchone())