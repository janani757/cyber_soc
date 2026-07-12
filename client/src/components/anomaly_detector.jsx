import { useState } from "react";
import axios from "axios";

export default function AnomalyDetector() {
  const [result, setResult] = useState(null);

  const detect = async () => {
    try {
      const res = await axios.post(
        "https://cyber-soc-1.onrender.com/detect",
        {
          features: [45, 78, 0.3, 12, 5]
        }
      );

      setResult(res.data);
    } catch (err) {
      console.error(err);
      setResult({ error: "Backend not responding" });
    }
  };

  return (
    <div className="card">
      <h2>🚨 AI Anomaly Detector</h2>

      <button onClick={detect}>Detect Anomaly</button>

      {result && (
        <pre>{JSON.stringify(result, null, 2)}</pre>
      )}
    </div>
  );
}