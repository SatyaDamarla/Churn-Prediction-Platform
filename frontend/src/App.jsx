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
  const [explanation, setExplanation] = useState(null);
  const [drift, setDrift] = useState(null);
  const [loading, setLoading] = useState(false);
  const [explainLoading, setExplainLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState(null);
  const [apiStatus, setApiStatus] = useState("checking");
  const [activeTab, setActiveTab] = useState("prediction");

  const handleChange = (field) => (e) => {
    const raw = e.target.value;
    const numericFields = ["Age", "Tenure", "MonthlyCharges", "TotalCharges"];
    const value =
      numericFields.includes(field) && raw !== "" ? Number(raw) : raw;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/history?limit=50`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data.predictions || []);
      }
    } catch {}
  };

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/stats`);
      if (res.ok) setStats(await res.json());
    } catch {}
  };

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/health`);
        setApiStatus(response.ok ? "online" : "offline");
      } catch {
        setApiStatus("offline");
      }
    };
    checkHealth();
    fetchHistory();
    fetchStats();
  }, []);

  const predict = async () => {
    setError("");
    setResult(null);
    setExplanation(null);

    const emptyField = Object.entries(form).find(([, value]) => value === "");
    if (emptyField) {
      setError(`Please fill ${emptyField[0]}`);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data?.detail ? JSON.stringify(data.detail) : "Prediction failed");
      } else {
        setResult(data);
        setActiveTab("prediction");
        fetchHistory();
        fetchStats();
        // Auto-fetch explanation and drift
        fetchExplanation();
        fetchDrift();
      }
    } catch {
      setError("Could not connect to backend API.");
      setApiStatus("offline");
    } finally {
      setLoading(false);
    }
  };

  const fetchDrift = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/drift`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (response.ok) setDrift(await response.json());
    } catch {}
  };

  const fetchExplanation = async () => {
    setExplainLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/explain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (response.ok) setExplanation(data);
    } catch {
      // explanation is optional, don't block
    } finally {
      setExplainLoading(false);
    }
  };

  const resetForm = () => {
    setForm(initialForm);
    setResult(null);
    setExplanation(null);
    setDrift(null);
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

  // Sort SHAP values for waterfall chart
  const shapEntries = useMemo(() => {
    if (!explanation?.shap_values) return [];
    return Object.entries(explanation.shap_values)
      .map(([feature, value]) => ({ feature, value }))
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  }, [explanation]);

  const maxShapAbs = useMemo(() => {
    if (!shapEntries.length) return 1;
    return Math.max(...shapEntries.map((e) => Math.abs(e.value)), 0.01);
  }, [shapEntries]);

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* Header */}
        <div style={styles.hero}>
          <div>
            <h1 style={styles.title}>Customer Churn Dashboard</h1>
            <p style={styles.subtitle}>
              Predict churn risk · Understand model decisions with SHAP
            </p>
          </div>
          <div
            style={{
              ...styles.statusBadge,
              background:
                apiStatus === "online" ? "#dcfce7" : apiStatus === "offline" ? "#fee2e2" : "#fef3c7",
              color:
                apiStatus === "online" ? "#166534" : apiStatus === "offline" ? "#b91c1c" : "#92400e",
            }}
          >
            {apiStatus === "online" ? "API Online" : apiStatus === "offline" ? "API Offline" : "Checking..."}
          </div>
        </div>

        {/* Stats Bar */}
        {stats && stats.total > 0 && (
          <div style={styles.statsBar}>
            <div style={styles.statItem}>
              <span style={styles.statValue}>{stats.total}</span>
              <span style={styles.statLabel}>Total Predictions</span>
            </div>
            <div style={styles.statDivider} />
            <div style={styles.statItem}>
              <span style={styles.statValue}>{stats.total_churn}</span>
              <span style={styles.statLabel}>Predicted Churn</span>
            </div>
            <div style={styles.statDivider} />
            <div style={styles.statItem}>
              <span style={styles.statValue}>
                {stats.total > 0 ? Math.round((stats.total_churn / stats.total) * 100) : 0}%
              </span>
              <span style={styles.statLabel}>Churn Rate</span>
            </div>
            <div style={styles.statDivider} />
            <div style={styles.statItem}>
              <span style={styles.statValue}>{stats.avg_probability ?? "—"}%</span>
              <span style={styles.statLabel}>Avg Probability</span>
            </div>
          </div>
        )}

        <div style={styles.layout}>
          {/* Input Form */}
          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <h2 style={styles.cardTitle}>Customer Inputs</h2>
              <p style={styles.cardSubtext}>Fill all fields before scoring.</p>
            </div>

            <div style={styles.formGrid}>
              <NumberField label="Age" value={form.Age} onChange={handleChange("Age")} placeholder="Enter age" />
              <SelectField label="Gender" value={form.Gender} onChange={handleChange("Gender")} options={options.Gender} />
              <NumberField label="Tenure" value={form.Tenure} onChange={handleChange("Tenure")} placeholder="Months" />
              <NumberField label="Monthly Charges" value={form.MonthlyCharges} onChange={handleChange("MonthlyCharges")} placeholder="e.g. 75.5" />
              <SelectField label="Contract Type" value={form.ContractType} onChange={handleChange("ContractType")} options={options.ContractType} />
              <SelectField label="Internet Service" value={form.InternetService} onChange={handleChange("InternetService")} options={options.InternetService} />
              <NumberField label="Total Charges" value={form.TotalCharges} onChange={handleChange("TotalCharges")} placeholder="e.g. 906" />
              <SelectField label="Tech Support" value={form.TechSupport} onChange={handleChange("TechSupport")} options={options.TechSupport} />
            </div>

            {error && <div style={styles.error}>{error}</div>}

            <div style={styles.buttonRow}>
              <button
                onClick={predict}
                disabled={loading}
                style={{ ...styles.primaryButton, opacity: loading ? 0.75 : 1, cursor: loading ? "not-allowed" : "pointer" }}
              >
                {loading ? "Scoring..." : "Predict Churn"}
              </button>
              <button onClick={resetForm} style={styles.secondaryButton}>Reset</button>
            </div>
          </section>

          {/* Results Panel */}
          <section style={styles.card}>
            {/* Tabs */}
            {result && (
              <div style={styles.tabs}>
                <button
                  onClick={() => setActiveTab("prediction")}
                  style={{ ...styles.tab, ...(activeTab === "prediction" ? styles.tabActive : {}) }}
                >
                  Prediction
                </button>
                <button
                  onClick={() => setActiveTab("explanation")}
                  style={{ ...styles.tab, ...(activeTab === "explanation" ? styles.tabActive : {}) }}
                >
                  {explainLoading ? "Loading SHAP..." : "SHAP Explanation"}
                </button>
                <button
                  onClick={() => setActiveTab("history")}
                  style={{ ...styles.tab, ...(activeTab === "history" ? styles.tabActive : {}) }}
                >
                  History
                </button>
              </div>
            )}

            {/* Drift Warning Banner */}
            {drift && drift.overall_drift && (
              <div style={styles.driftBanner}>
                <span style={styles.driftIcon}>⚠️</span>
                <div>
                  <div style={styles.driftTitle}>Data Drift Detected</div>
                  <div style={styles.driftText}>
                    {drift.drifted_features.join(", ")} {drift.drifted_features.length === 1 ? "is" : "are"} outside the training distribution. Prediction confidence may be reduced.
                  </div>
                </div>
              </div>
            )}

            {!result && (
              <>
                <div style={styles.cardHeader}>
                  <h2 style={styles.cardTitle}>Prediction Summary</h2>
                  <p style={styles.cardSubtext}>Model output, risk level, and SHAP explanation.</p>
                </div>
                <div style={styles.emptyState}>
                  Submit the form to see churn probability, risk summary, and feature explanations.
                </div>
              </>
            )}

            {/* Prediction Tab */}
            {result && activeTab === "prediction" && (
              <>
                <div style={styles.metricsGrid}>
                  <MetricCard label="Churn Probability" value={`${probabilityPercent}%`} />
                  <MetricCard label="Prediction" value={result.churn_label === 1 ? "Will Churn" : "Likely to Stay"} />
                </div>

                <div style={{ ...styles.badge, background: `${riskColor}15`, color: riskColor }}>
                  {riskLabel}
                </div>

                <div style={styles.meterSection}>
                  <div style={styles.meterHeader}>
                    <span style={styles.meterLabel}>Risk Meter</span>
                    <span style={styles.meterValue}>{probabilityPercent}%</span>
                  </div>
                  <div style={styles.meterTrack}>
                    <div style={{ ...styles.meterFill, width: `${probabilityPercent}%`, background: riskColor }} />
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
                  <pre style={styles.pre}>{JSON.stringify(result, null, 2)}</pre>
                </div>
              </>
            )}

            {/* SHAP Explanation Tab */}
            {result && activeTab === "explanation" && (
              <div>
                <div style={styles.cardHeader}>
                  <h2 style={styles.cardTitle}>SHAP Feature Importance</h2>
                  <p style={styles.cardSubtext}>
                    How each feature pushed the prediction{" "}
                    <span style={{ color: "#dc2626", fontWeight: 700 }}>toward churn ↑</span> or{" "}
                    <span style={{ color: "#16a34a", fontWeight: 700 }}>away from churn ↓</span>
                  </p>
                </div>

                {explainLoading && (
                  <div style={styles.emptyState}>Computing SHAP values...</div>
                )}

                {!explainLoading && explanation && (
                  <>
                    <div style={styles.shapInfo}>
                      <span>Base rate: <strong>{(explanation.base_value * 100).toFixed(1)}%</strong></span>
                      <span>Final prediction: <strong>{(explanation.prediction * 100).toFixed(1)}%</strong></span>
                    </div>

                    <div style={styles.shapChart}>
                      {shapEntries.map(({ feature, value }) => {
                        const isPositive = value >= 0;
                        const barWidth = Math.abs(value) / maxShapAbs * 100;
                        const color = isPositive ? "#dc2626" : "#16a34a";
                        const bgColor = isPositive ? "#fef2f2" : "#f0fdf4";

                        return (
                          <div key={feature} style={{ ...styles.shapRow, background: bgColor }}>
                            <div style={styles.shapFeatureName}>{feature}</div>
                            <div style={styles.shapBarWrapper}>
                              <div style={styles.shapBarCenter}>
                                {!isPositive && (
                                  <div style={{
                                    ...styles.shapBar,
                                    width: `${barWidth}%`,
                                    background: color,
                                    marginLeft: "auto",
                                    borderRadius: "4px 0 0 4px",
                                  }} />
                                )}
                                <div style={styles.shapCenterLine} />
                                {isPositive && (
                                  <div style={{
                                    ...styles.shapBar,
                                    width: `${barWidth}%`,
                                    background: color,
                                    borderRadius: "0 4px 4px 0",
                                  }} />
                                )}
                              </div>
                            </div>
                            <div style={{
                              ...styles.shapValue,
                              color,
                            }}>
                              {isPositive ? "+" : ""}{value.toFixed(3)}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div style={styles.shapLegend}>
                      <span style={{ color: "#dc2626" }}>■ Increases churn risk</span>
                      <span style={{ color: "#16a34a" }}>■ Decreases churn risk</span>
                    </div>
                  </>
                )}

                {!explainLoading && !explanation && (
                  <div style={styles.emptyState}>
                    SHAP explanation unavailable. Try re-running prediction.
                  </div>
                )}
              </div>
            )}

            {/* History Tab */}
            {result && activeTab === "history" && (
              <div>
                <div style={styles.cardHeader}>
                  <h2 style={styles.cardTitle}>Prediction History</h2>
                  <p style={styles.cardSubtext}>Persisted across sessions · Last 50 predictions.</p>
                </div>

                {history.length === 0 && (
                  <div style={styles.emptyState}>No predictions logged yet.</div>
                )}

                {history.length > 0 && (
                  <div style={styles.tableWrapper}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          <th style={styles.th}>#</th>
                          <th style={styles.th}>Time</th>
                          <th style={styles.th}>Age</th>
                          <th style={styles.th}>Tenure</th>
                          <th style={styles.th}>Contract</th>
                          <th style={styles.th}>Probability</th>
                          <th style={styles.th}>Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((row) => (
                          <tr key={row.id}>
                            <td style={styles.td}>{row.id}</td>
                            <td style={styles.td}>
                              {new Date(row.timestamp).toLocaleString()}
                            </td>
                            <td style={styles.td}>{row.age}</td>
                            <td style={styles.td}>{row.tenure}</td>
                            <td style={styles.td}>{row.contract_type}</td>
                            <td style={styles.td}>
                              {Math.round(row.churn_probability * 100)}%
                            </td>
                            <td style={{
                              ...styles.td,
                              fontWeight: 700,
                              color: row.churn_label === 1 ? "#dc2626" : "#16a34a"
                            }}>
                              {row.churn_label === 1 ? "Churn" : "Stay"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Always show history at bottom if no tabs yet */}
            {!result && history.length > 0 && (
              <div style={styles.historyBox}>
                <div style={styles.historyTitle}>Recent Predictions</div>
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
                      {history.map((row) => (
                        <tr key={row.id}>
                          <td style={styles.td}>{new Date(row.timestamp).toLocaleTimeString()}</td>
                          <td style={styles.td}>{row.age}</td>
                          <td style={styles.td}>{row.tenure}</td>
                          <td style={styles.td}>{Math.round(row.churn_probability * 100)}%</td>
                          <td style={{
                            ...styles.td,
                            fontWeight: 700,
                            color: row.churn_label === 1 ? "#dc2626" : "#16a34a"
                          }}>
                            {row.churn_label === 1 ? "Churn" : "Stay"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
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
      <input type="number" value={value} onChange={onChange} placeholder={placeholder} style={styles.input} />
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
          <option key={option} value={option}>{option}</option>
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
  container: { maxWidth: "1200px", margin: "0 auto" },
  hero: {
    marginBottom: "20px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    flexWrap: "wrap",
  },
  title: { margin: 0, fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, letterSpacing: "-0.5px" },
  subtitle: { margin: "8px 0 0 0", color: "#6b7280", fontSize: "15px" },
  statusBadge: { padding: "10px 14px", borderRadius: "999px", fontWeight: 700, fontSize: "14px", alignSelf: "flex-start", whiteSpace: "nowrap" },
  layout: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "20px" },
  card: { background: "#ffffff", borderRadius: "20px", padding: "22px", boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)", border: "1px solid #e5e7eb" },
  cardHeader: { marginBottom: "18px" },
  cardTitle: { margin: 0, fontSize: "22px", fontWeight: 700 },
  cardSubtext: { margin: "6px 0 0 0", fontSize: "14px", color: "#6b7280" },
  formGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" },
  fieldWrap: { minWidth: 0 },
  label: { display: "block", marginBottom: "8px", fontSize: "14px", fontWeight: 600, color: "#374151" },
  input: { width: "100%", padding: "12px 14px", borderRadius: "12px", border: "1px solid #d1d5db", fontSize: "14px", outline: "none", boxSizing: "border-box", background: "#fff" },
  error: { marginTop: "16px", background: "#fef2f2", color: "#b91c1c", border: "1px solid #fecaca", padding: "12px 14px", borderRadius: "12px", fontSize: "14px" },
  buttonRow: { display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "20px" },
  primaryButton: { flex: "1 1 220px", padding: "12px 16px", borderRadius: "12px", border: "none", background: "#2563eb", color: "#fff", fontSize: "15px", fontWeight: 700 },
  secondaryButton: { flex: "1 1 140px", padding: "12px 16px", borderRadius: "12px", border: "1px solid #d1d5db", background: "#fff", color: "#111827", fontSize: "15px", fontWeight: 600, cursor: "pointer" },
  emptyState: { color: "#6b7280", background: "#f9fafb", border: "1px dashed #d1d5db", borderRadius: "16px", padding: "24px", fontSize: "15px" },
  tabs: { display: "flex", gap: "4px", marginBottom: "20px", background: "#f3f4f6", borderRadius: "12px", padding: "4px" },
  tab: { flex: 1, padding: "8px 12px", borderRadius: "8px", border: "none", background: "transparent", fontSize: "14px", fontWeight: 600, cursor: "pointer", color: "#6b7280" },
  tabActive: { background: "#fff", color: "#111827", boxShadow: "0 1px 4px rgba(0,0,0,0.1)" },
  metricsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "14px", marginBottom: "18px" },
  metricCard: { background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: "16px", padding: "16px" },
  metricLabel: { fontSize: "13px", color: "#6b7280", marginBottom: "6px" },
  metricValue: { fontSize: "22px", fontWeight: 800 },
  badge: { display: "inline-block", padding: "8px 14px", borderRadius: "999px", fontWeight: 700, fontSize: "14px", marginBottom: "20px" },
  meterSection: { marginBottom: "22px" },
  meterHeader: { display: "flex", justifyContent: "space-between", marginBottom: "8px" },
  meterLabel: { fontWeight: 600 },
  meterValue: { fontWeight: 700 },
  meterTrack: { width: "100%", height: "18px", background: "#e5e7eb", borderRadius: "999px", overflow: "hidden" },
  meterFill: { height: "100%", borderRadius: "999px", transition: "width 0.5s ease" },
  insightBox: { background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "16px", padding: "16px", marginBottom: "18px" },
  insightTitle: { fontWeight: 700, marginBottom: "8px" },
  insightText: { fontSize: "14px", lineHeight: 1.6, color: "#1f2937" },
  rawBox: { background: "#111827", color: "#f9fafb", borderRadius: "16px", padding: "16px", marginBottom: "24px" },
  rawTitle: { fontWeight: 700, marginBottom: "10px" },
  pre: { margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: "13px", lineHeight: 1.5 },
  // Drift styles
  driftBanner: { display: "flex", gap: "12px", alignItems: "flex-start", background: "#fffbeb", border: "1px solid #fcd34d", borderRadius: "12px", padding: "14px 16px", marginBottom: "16px" },
  driftIcon: { fontSize: "20px", flexShrink: 0 },
  driftTitle: { fontWeight: 700, fontSize: "14px", color: "#92400e", marginBottom: "4px" },
  driftText: { fontSize: "13px", color: "#78350f", lineHeight: 1.5 },
  // Stats bar
  statsBar: { display: "flex", alignItems: "center", background: "#fff", borderRadius: "16px", padding: "16px 24px", marginBottom: "20px", boxShadow: "0 4px 16px rgba(15,23,42,0.06)", border: "1px solid #e5e7eb", flexWrap: "wrap", gap: "12px" },
  statItem: { display: "flex", flexDirection: "column", alignItems: "center", flex: 1, minWidth: "80px" },
  statValue: { fontSize: "22px", fontWeight: 800, color: "#111827" },
  statLabel: { fontSize: "12px", color: "#6b7280", marginTop: "2px" },
  statDivider: { width: "1px", height: "36px", background: "#e5e7eb" },
  // SHAP styles
  shapInfo: { display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#6b7280", marginBottom: "16px", padding: "10px 14px", background: "#f9fafb", borderRadius: "10px" },
  shapChart: { display: "flex", flexDirection: "column", gap: "6px", marginBottom: "16px" },
  shapRow: { display: "flex", alignItems: "center", gap: "10px", padding: "8px 12px", borderRadius: "10px" },
  shapFeatureName: { width: "130px", fontSize: "13px", fontWeight: 600, flexShrink: 0 },
  shapBarWrapper: { flex: 1 },
  shapBarCenter: { display: "flex", alignItems: "center", height: "16px", position: "relative" },
  shapCenterLine: { width: "2px", height: "100%", background: "#d1d5db", flexShrink: 0 },
  shapBar: { height: "12px", minWidth: "2px", transition: "width 0.4s ease" },
  shapValue: { width: "60px", fontSize: "12px", fontWeight: 700, textAlign: "right", flexShrink: 0 },
  shapLegend: { display: "flex", gap: "16px", fontSize: "12px", color: "#6b7280", justifyContent: "center" },
  historyBox: { marginTop: "24px", background: "#ffffff", borderRadius: "16px", border: "1px solid #e5e7eb", padding: "16px" },
  historyTitle: { fontWeight: "700", marginBottom: "10px" },
  tableWrapper: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "13px" },
  th: { textAlign: "left", padding: "10px 8px", borderBottom: "1px solid #d1d5db", color: "#374151", fontWeight: 700 },
  td: { padding: "10px 8px", borderBottom: "1px solid #eee", color: "#111827" },
};