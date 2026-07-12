import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import axios from "axios";

import GeoMap from "./components/geomap";
import ThreatChart from "./components/threatchart";
import ChatCopilot from "./components/chat_copilot";
import AnomalyDetector from "./components/anomaly_detector";
import AttackGraph from "./components/attack_flow";

import "./App.css";

const socket = io("https://cyber-soc-1.onrender.com");
export default function App() {
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    socket.on("threat_alert", (data) => {
      setAlerts((prev) => [data, ...prev]);
    });

    return () => socket.disconnect();
  }, []);

  return (
    <div className="dashboard">
      <h1>🔥 ENTERPRISE SOC CYBER DASHBOARD</h1>

      {/* LIVE ALERT FEED */}
      <div className="card">
        <h2>🚨 Live Threat Feed</h2>

        {alerts.map((a, i) => (
          <div key={i} className="alert">
            <p>IP: {a.ip}</p>
            <p>Score: {a.score}</p>
            <p>Status: {a.status}</p>
          </div>
        ))}
      </div>

      {/* GRID DASHBOARD */}
      <div className="grid">
        <GeoMap />
        <ThreatChart />
      </div>

      {/* AI + ML + GRAPH */}
      <div className="grid">
        <ChatCopilot />
        <AnomalyDetector />
      </div>

      <AttackGraph />
    </div>
  );
}