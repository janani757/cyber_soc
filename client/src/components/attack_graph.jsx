import { useEffect, useRef } from "react";
import { Network } from "vis-network";
import io from "socket.io-client";

const socket = io("https://cyber-soc-1.onrender.com");

export default function AttackGraph() {
  const containerRef = useRef(null);

  useEffect(() => {
    socket.on("attack_graph", (graph) => {
      const nodes = graph.nodes.map((n) => ({
        id: n.id,
        label: `${n.label}\n${n.group}`,
        color:
          n.group === "Ransomware"
            ? "red"
            : n.group === "Botnet"
            ? "orange"
            : "cyan",
      }));

      const edges = graph.edges.map((e) => ({
        from: e.from,
        to: e.to,
        label: e.type,
      }));

      new Network(
        containerRef.current,
        { nodes, edges },
        {
          nodes: { shape: "dot", size: 16 },
          physics: { enabled: true },
        }
      );
    });
  }, []);

  return (
    <div className="card">
      <h2>🛰 Live Global Attack Correlation Graph</h2>
      <div ref={containerRef} style={{ height: "500px" }} />
    </div>
  );
}