import { useEffect, useMemo, useState } from "react";

const API_BASE_URL = import.meta.env.DEV
  ? "http://127.0.0.1:8000/api"
  : "/api";

const initialForm = {
  Age: "",
  Gender: "",
  Tenure: "",
  MonthlyCharges: "",
  ContractType: "",
  InternetService: "",
  TotalCharges: "",
  TechSupport: "",
};

const options = {
  Gender: ["Male", "Female"],
  ContractType: ["Month-to-month", "One year", "Two year"],
  InternetService: ["DSL", "Fiber optic", "No"],
  TechSupport: ["Yes", "No"],
};

export default function App() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [apiStatus, setApiStatus] = useState("checking");

  const handleChange = (field) => (e) => {
    const raw = e.target.value;
    const numericFields = ["Age", "Tenure", "MonthlyCharges", "TotalCharges"];
    const value =
      numericFields.includes(field) && raw !== "" ? Number(raw) : raw;

    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/health`);
        if (response.ok) {
          setApiStatus("online");
        } else {
          setApiStatus("offline");
        }
      } catch {
        setApiStatus("offline");
      }
    };

    checkHealth();
  }, []);

  const predict = async () => {
    setError("");
    setResult(null);

    const emptyField = Object.entries(form).find(([, value]) => value === "");
    if (emptyField) {
      setError(`Please fill ${emptyField[0]}`);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(
          data?.detail ? JSON.stringify(data.detail) : "Prediction failed"
        );
      } else {
        setResult(data);

        const newEntry = {
          ...form,
          probability: data.churn_probability,
          label: data.churn_label,
          time: new Date().toLocaleTimeString(),
        };

        setHistory((prev) => [newEntry, ...prev].slice(0, 8));
      }
    } catch {
      setError("Could not connect to backend API.");
      setApiStatus("offline");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm(initialForm);
    setResult(null);
    setError("");
  };

  const probabilityPercent = result
    ? Math.round(result.churn_probability * 100)
    : 0;

  const riskLabel = useMemo(() => {
    if (!result) return "";
    if (probabilityPercent >= 70) return "High Risk";
    if (probabilityPercent >= 40) return "Medium Risk";
    return "Low Risk";
  }, [result, probabilityPercent]);

  const riskColor =
    probabilityPercent >= 70
      ? "#dc2626"
      : probabilityPercent >= 40
      ? "#d97706"
      : "#16a34a";

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.hero}>
          <div>
            <h1 style={styles.title}>Customer Churn Dashboard</h1>
            <p style={styles.subtitle}>
              Predict churn risk from customer features using your ML API.
            </p>
          </div>

          <div
            style={{
              ...styles.statusBadge,
              background:
                apiStatus === "online"
                  ? "#dcfce7"
                  : apiStatus === "offline"
                  ? "#fee2e2"
                  : "#fef3c7",
              color:
                apiStatus === "online"
                  ? "#166534"
                  : apiStatus === "offline"
                  ? "#b91c1c"
                  : "#92400e",
            }}
          >
            {apiStatus === "online"
              ? "API Online"
              : apiStatus === "offline"
              ? "API Offline"
              : "Checking API..."}
          </div>
        </div>

        <div style={styles.layout}>
          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h2 style={styles.cardTitle}>Customer Inputs</h2>
                <p style={styles.cardSubtext}>
                  Fill all fields before scoring.
                </p>
              </div>
            </div>

            <div style={styles.formGrid}>
              <NumberField
                label="Age"
                value={form.Age}
                onChange={handleChange("Age")}
                placeholder="Enter age"
              />
              <SelectField
                label="Gender"
                value={form.Gender}
                onChange={handleChange("Gender")}
                options={options.Gender}
              />
              <NumberField
                label="Tenure"
                value={form.Tenure}
                onChange={handleChange("Tenure")}
                placeholder="Months"
              />
              <NumberField
                label="Monthly Charges"
                value={form.MonthlyCharges}
                onChange={handleChange("MonthlyCharges")}
                placeholder="e.g. 75.5"
              />
              <SelectField
                label="Contract Type"
                value={form.ContractType}
                onChange={handleChange("ContractType")}
                options={options.ContractType}
              />
              <SelectField
                label="Internet Service"
                value={form.InternetService}
                onChange={handleChange("InternetService")}
                options={options.InternetService}
              />
              <NumberField
                label="Total Charges"
                value={form.TotalCharges}
                onChange={handleChange("TotalCharges")}
                placeholder="e.g. 906"
              />
              <SelectField
                label="Tech Support"
                value={form.TechSupport}
                onChange={handleChange("TechSupport")}
                options={options.TechSupport}
              />
            </div>

            {error && <div style={styles.error}>{error}</div>}

            <div style={styles.buttonRow}>
              <button
                onClick={predict}
                disabled={loading}
                style={{
                  ...styles.primaryButton,
                  opacity: loading ? 0.75 : 1,
                  cursor: loading ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "Scoring..." : "Predict Churn"}
              </button>

              <button onClick={resetForm} style={styles.secondaryButton}>
                Reset
              </button>
            </div>
          </section>

          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h2 style={styles.cardTitle}>Prediction Summary</h2>
                <p style={styles.cardSubtext}>
                  Model output, risk level, and interpretation.
                </p>
              </div>
            </div>

            {!result && (
              <div style={styles.emptyState}>
                Submit the form to see churn probability and risk summary.
              </div>
            )}

            {result && (
              <>
                <div style={styles.metricsGrid}>
                  <MetricCard
                    label="Churn Probability"
                    value={`${probabilityPercent}%`}
                  />
                  <MetricCard
                    label="Prediction"
                    value={
                      result.churn_label === 1 ? "Will Churn" : "Likely to Stay"
                    }
                  />
                </div>

                <div
                  style={{
                    ...styles.badge,
                    background: `${riskColor}15`,
                    color: riskColor,
                  }}
                >
                  {riskLabel}
                </div>

                <div style={styles.meterSection}>
                  <div style={styles.meterHeader}>
                    <span style={styles.meterLabel}>Risk Meter</span>
                    <span style={styles.meterValue}>{probabilityPercent}%</span>
                  </div>

                  <div style={styles.meterTrack}>
                    <div
                      style={{
                        ...styles.meterFill,
                        width: `${probabilityPercent}%`,
                        background: riskColor,
                      }}
                    />
                  </div>
                </div>

                <div style={styles.insightBox}>
                  <div style={styles.insightTitle}>Interpretation</div>
                  <div style={styles.insightText}>
                    {result.churn_label === 1
                      ? "This customer is predicted to churn. Consider targeted retention actions such as proactive outreach, support engagement, or plan incentives."
                      : "This customer is predicted to stay. Current churn risk appears relatively low for the submitted profile."}
                  </div>
                </div>

                <div style={styles.rawBox}>
                  <div style={styles.rawTitle}>Raw Model Output</div>
                  <pre style={styles.pre}>
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </div>
              </>
            )}

            <div style={styles.historyBox}>
              <div style={styles.historyTitle}>Recent Predictions</div>

              {history.length === 0 && (
                <div style={{ color: "#6b7280" }}>No predictions yet.</div>
              )}

              {history.length > 0 && (
                <div style={styles.tableWrapper}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Time</th>
                        <th style={styles.th}>Age</th>
                        <th style={styles.th}>Tenure</th>
                        <th style={styles.th}>Probability</th>
                        <th style={styles.th}>Prediction</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((row, i) => (
                        <tr key={i}>
                          <td style={styles.td}>{row.time}</td>
                          <td style={styles.td}>{row.Age}</td>
                          <td style={styles.td}>{row.Tenure}</td>
                          <td style={styles.td}>
                            {Math.round(row.probability * 100)}%
                          </td>
                          <td style={styles.td}>
                            {row.label === 1 ? "Churn" : "Stay"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value }) {
  return (
    <div style={styles.metricCard}>
      <div style={styles.metricLabel}>{label}</div>
      <div style={styles.metricValue}>{value}</div>
    </div>
  );
}

function NumberField({ label, value, onChange, placeholder }) {
  return (
    <div style={styles.fieldWrap}>
      <label style={styles.label}>{label}</label>
      <input
        type="number"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        style={styles.input}
      />
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <div style={styles.fieldWrap}>
      <label style={styles.label}>{label}</label>
      <select value={value} onChange={onChange} style={styles.input}>
        <option value="">Select {label}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%)",
    padding: "24px 16px",
    fontFamily: "Inter, Arial, sans-serif",
    color: "#111827",
  },
  container: {
    maxWidth: "1200px",
    margin: "0 auto",
  },
  hero: {
    marginBottom: "20px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    flexWrap: "wrap",
  },
  title: {
    margin: 0,
    fontSize: "clamp(28px, 4vw, 40px)",
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },
  subtitle: {
    margin: "8px 0 0 0",
    color: "#6b7280",
    fontSize: "15px",
  },
  statusBadge: {
    padding: "10px 14px",
    borderRadius: "999px",
    fontWeight: 700,
    fontSize: "14px",
    alignSelf: "flex-start",
    whiteSpace: "nowrap",
  },
  layout: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
    gap: "20px",
  },
  card: {
    background: "#ffffff",
    borderRadius: "20px",
    padding: "22px",
    boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)",
    border: "1px solid #e5e7eb",
  },
  cardHeader: {
    marginBottom: "18px",
  },
  cardTitle: {
    margin: 0,
    fontSize: "22px",
    fontWeight: 700,
  },
  cardSubtext: {
    margin: "6px 0 0 0",
    fontSize: "14px",
    color: "#6b7280",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "14px",
  },
  fieldWrap: {
    minWidth: 0,
  },
  label: {
    display: "block",
    marginBottom: "8px",
    fontSize: "14px",
    fontWeight: 600,
    color: "#374151",
  },
  input: {
    width: "100%",
    padding: "12px 14px",
    borderRadius: "12px",
    border: "1px solid #d1d5db",
    fontSize: "14px",
    outline: "none",
    boxSizing: "border-box",
    background: "#fff",
  },
  error: {
    marginTop: "16px",
    background: "#fef2f2",
    color: "#b91c1c",
    border: "1px solid #fecaca",
    padding: "12px 14px",
    borderRadius: "12px",
    fontSize: "14px",
  },
  buttonRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    marginTop: "20px",
  },
  primaryButton: {
    flex: "1 1 220px",
    padding: "12px 16px",
    borderRadius: "12px",
    border: "none",
    background: "#2563eb",
    color: "#fff",
    fontSize: "15px",
    fontWeight: 700,
  },
  secondaryButton: {
    flex: "1 1 140px",
    padding: "12px 16px",
    borderRadius: "12px",
    border: "1px solid #d1d5db",
    background: "#fff",
    color: "#111827",
    fontSize: "15px",
    fontWeight: 600,
    cursor: "pointer",
  },
  emptyState: {
    color: "#6b7280",
    background: "#f9fafb",
    border: "1px dashed #d1d5db",
    borderRadius: "16px",
    padding: "24px",
    fontSize: "15px",
  },
  metricsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "14px",
    marginBottom: "18px",
  },
  metricCard: {
    background: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: "16px",
    padding: "16px",
  },
  metricLabel: {
    fontSize: "13px",
    color: "#6b7280",
    marginBottom: "6px",
  },
  metricValue: {
    fontSize: "22px",
    fontWeight: 800,
  },
  badge: {
    display: "inline-block",
    padding: "8px 14px",
    borderRadius: "999px",
    fontWeight: 700,
    fontSize: "14px",
    marginBottom: "20px",
  },
  meterSection: {
    marginBottom: "22px",
  },
  meterHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "8px",
  },
  meterLabel: {
    fontWeight: 600,
  },
  meterValue: {
    fontWeight: 700,
  },
  meterTrack: {
    width: "100%",
    height: "18px",
    background: "#e5e7eb",
    borderRadius: "999px",
    overflow: "hidden",
  },
  meterFill: {
    height: "100%",
    borderRadius: "999px",
  },
  insightBox: {
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "16px",
    padding: "16px",
    marginBottom: "18px",
  },
  insightTitle: {
    fontWeight: 700,
    marginBottom: "8px",
  },
  insightText: {
    fontSize: "14px",
    lineHeight: 1.6,
    color: "#1f2937",
  },
  rawBox: {
    background: "#111827",
    color: "#f9fafb",
    borderRadius: "16px",
    padding: "16px",
    marginBottom: "24px",
  },
  rawTitle: {
    fontWeight: 700,
    marginBottom: "10px",
  },
  pre: {
    margin: 0,
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    fontSize: "13px",
    lineHeight: 1.5,
  },
  historyBox: {
    marginTop: "24px",
    background: "#ffffff",
    borderRadius: "16px",
    border: "1px solid #e5e7eb",
    padding: "16px",
  },
  historyTitle: {
    fontWeight: "700",
    marginBottom: "10px",
  },
  tableWrapper: {
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "13px",
  },
  th: {
    textAlign: "left",
    padding: "10px 8px",
    borderBottom: "1px solid #d1d5db",
    color: "#374151",
    fontWeight: 700,
  },
  td: {
    padding: "10px 8px",
    borderBottom: "1px solid #eee",
    color: "#111827",
  },
};