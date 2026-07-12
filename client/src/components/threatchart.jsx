import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
} from "chart.js";
import { useEffect, useState } from "react";
import axios from "axios";

ChartJS.register(LineElement, CategoryScale, LinearScale, PointElement);

export default function ThreatChart() {
  const [chart, setChart] = useState(null);

  useEffect(() => {
    const load = async () => {
      const res = await axios.get("https://cyber-soc-1.onrender.com/stats");

      setChart({
        labels: res.data.labels,
        datasets: [
          {
            label: "Threat Score",
            data: res.data.values,
            borderColor: "red",
            backgroundColor: "rgba(255,0,0,0.2)",
          },
        ],
      });
    };

    load();
  }, []);

  return (
    <div className="card">
      <h2>📊 Threat Analytics</h2>
      {chart && <Line data={chart} />}
    </div>
  );
}