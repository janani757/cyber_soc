import { useEffect, useRef, useState } from "react";
import { Network } from "vis-network";
import API from "../services/api";

export default function AttackGraph() {
  const containerRef = useRef(null);
  const networkRef = useRef(null);
  const [message, setMessage] = useState("Loading attack correlation data...");
  const [lastUpdated, setLastUpdated] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadGraph = async () => {
      try {
        const response = await API.get("/api/attack-flow");
        if (!mounted) return;

        const graph = response.data || {};
        const sourceNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
        const sourceEdges = Array.isArray(graph.edges) ? graph.edges : [];

        if (!sourceNodes.length) {
          setMessage("No source-IP events available. Run anomaly detection with an IP address.");
          if (networkRef.current) {
            networkRef.current.destroy();
            networkRef.current = null;
          }
          return;
        }

        const nodes = sourceNodes.map((node) => ({
          id: node.id,
          label: `${node.label}\n${node.group || "Event"}\nRisk: ${node.riskScore ?? 0}`,
          color: {
            background:
              node.group === "MALICIOUS" ? "#ff477e" : "#16c7d9",
            border: "#ffffff"
          },
          font: { color: "#ffffff" }
        }));

        const edges = sourceEdges.map((edge, index) => ({
          id: `${edge.from}-${edge.to}-${index}`,
          from: edge.from,
          to: edge.to,
          label: `${edge.type || "Observation"} (${edge.count || 1})`,
          arrows: "to",
          color: { color: "#ff4d8d" }
        }));

        const data = { nodes, edges };
        const options = {
          autoResize: true,
          nodes: {
            shape: "dot",
            size: 18,
            borderWidth: 2
          },
          edges: {
            smooth: true,
            font: { color: "#ffffff", size: 11 }
          },
          physics: {
            enabled: true,
            stabilization: { iterations: 100 }
          },
          interaction: {
            hover: true,
            navigationButtons: true
          }
        };

        if (!networkRef.current) {
          networkRef.current = new Network(
            containerRef.current,
            data,
            options
          );
        } else {
          networkRef.current.setData(data);
        }

        setMessage(
          `${sourceNodes.length} source nodes · ${sourceEdges.length} correlation links`
        );
        setLastUpdated(new Date().toLocaleTimeString());
      } catch (error) {
        if (mounted) {
          setMessage(
            error.response?.data?.error ||
            "Unable to load attack-flow data from backend."
          );
        }
      }
    };

    loadGraph();
    const interval = setInterval(loadGraph, 10000);

    return () => {
      mounted = false;
      clearInterval(interval);
      if (networkRef.current) {
        networkRef.current.destroy();
        networkRef.current = null;
      }
    };
  }, []);

  return (
    <div className="card">
      <h2>Live Attack Correlation Graph</h2>
      <p>{message}</p>
      {lastUpdated && <small>Updated: {lastUpdated}</small>}
      <div
        ref={containerRef}
        style={{ height: "500px", width: "100%" }}
      />
    </div>
  );
}
