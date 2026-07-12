import { MapContainer, TileLayer, CircleMarker } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export default function AttackMap({ data }) {

  return (
    <MapContainer center={[20, 78]} zoom={3} style={{ height: "400px" }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

      {data.map((a, i) => (
        <CircleMarker
          key={i}
          center={[a.lat, a.lon]}
          radius={15}
          pathOptions={{
            color: a.severity === "HIGH" ? "red" : "orange"
          }}
        />
      ))}
    </MapContainer>
  );
}