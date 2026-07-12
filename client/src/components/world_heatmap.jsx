import { MapContainer, TileLayer, CircleMarker } from "react-leaflet";

export default function WorldHeatMap({ attacks }) {

  return (
    <MapContainer center={[20, 0]} zoom={2} style={{ height: "500px" }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

      {attacks.map((a, i) => (
        <CircleMarker
          key={i}
          center={[a.lat, a.lon]}
          radius={20 * (a.score / 100)}
          pathOptions={{
            color: a.score > 80 ? "red" : "orange",
            fillOpacity: 0.6
          }}
        />
      ))}
    </MapContainer>
  );
}