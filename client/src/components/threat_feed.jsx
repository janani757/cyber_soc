export default function ThreatFeed({ alerts }) {
  return (
    <div>
      <h3>Live Feed</h3>
      {alerts.map((a, i) => (
        <div key={i} style={{ color: "red" }}>
          {a.ip} - {a.severity}
        </div>
      ))}
    </div>
  );
}