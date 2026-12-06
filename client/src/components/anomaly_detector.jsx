import { useState } from "react";
import API from "../services/api";

export default function AnomalyDetector() {
  const [form, setForm] = useState({
    ip: "",
    dur: 1,
    spkts: 10,
    dpkts: 10,
    sbytes: 1000,
    dbytes: 1000,
    rate: 100
  });

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: name === "ip" ? value : value === "" ? "" : Number(value)
    }));
  };

  const detect = async () => {
    if (!form.ip.trim()) {
      setResult({ error: "Please enter the source IP address." });
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response = await API.post("/api/anomaly-detect", form);
      setResult(response.data);
    } catch (error) {
      setResult({
        error:
          error.response?.data?.error ||
          error.message ||
          "Backend not responding"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <h2>AI Anomaly Detector</h2>
      <p>Submit source IP and network traffic features for AI detection.</p>

      {Object.entries(form).map(([key, value]) => (
        <div key={key}>
          <label htmlFor={`feature-${key}`}>
            {key === "ip" ? "SOURCE IP ADDRESS" : key.toUpperCase()}
          </label>
          <input
            id={`feature-${key}`}
            name={key}
            type={key === "ip" ? "text" : "number"}
            step={key === "ip" ? undefined : "any"}
            placeholder={key === "ip" ? "Example: 8.8.8.8" : ""}
            value={value}
            onChange={handleChange}
          />
          <br /><br />
        </div>
      ))}

      <button onClick={detect} disabled={loading}>
        {loading ? "Analysing..." : "Detect Anomaly"}
      </button>

      {result && (
        <div>
          <h3>Prediction Result</h3>

          {result.error ? (
            <p role="alert">{result.error}</p>
          ) : (
            <>
              <p><b>Status:</b> {result.prediction}</p>
              <p><b>Risk Score:</b> {result.riskScore}%</p>
              <p><b>Risk Level:</b> {result.riskLevel}</p>
              <p><b>Estimated Attack Type:</b> {result.attackType}</p>
              {result.prediction === "MALICIOUS" && (
                <p><b>Attack Type Confidence:</b> {result.attackTypeConfidence}%</p>
              )}
              <p><b>Source IP:</b> {result.event?.sourceIp}</p>
              <p><b>Event ID:</b> {result.event?.id}</p>
              <p>The prediction has been saved to the backend event store.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
