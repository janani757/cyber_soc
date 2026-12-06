
import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

// Automatically zoom to India when an Indian attack is detected
function MapController({ attacks }) {
  const map = useMap();

  useEffect(() => {
    const indiaAttacks = attacks.filter((a) => {
      const lat = Number(a.lat);
      const lon = Number(a.lon);

      return (
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        lat >= 6 &&
        lat <= 37 &&
        lon >= 68 &&
        lon <= 98
      );
    });

    if (indiaAttacks.length > 0) {
      map.setView([22.5, 79], 5, {
        animate: true
      });
    } else {
      map.setView([20, 0], 2, {
        animate: true
      });
    }
  }, [attacks, map]);

  return null;
}

export default function AttackMap({ data = [] }) {
  const validAttacks = data.filter((a) => {
    const lat = Number(a.lat);
    const lon = Number(a.lon);

    return (
      a.lat !== null &&
      a.lon !== null &&
      a.lat !== "" &&
      a.lon !== "" &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    );
  });

  const getColor = (severity) => {
    switch (String(severity).toUpperCase()) {
      case "HIGH":
        return "#ff315a";
      case "MEDIUM":
        return "#ff9f43";
      case "LOW":
        return "#35e6ff";
      default:
        return "#b47cff";
    }
  };

  return (
    <MapContainer
      center={[20, 0]}
      zoom={2}
      minZoom={2}
      maxZoom={18}
      worldCopyJump={true}
      style={{
        height: "400px",
        width: "100%",
        background: "#0b1224"
      }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap contributors"
      />

      <MapController attacks={validAttacks} />

      {validAttacks.map((a, i) => (
        <CircleMarker
          key={a.id || i}
          center={[Number(a.lat), Number(a.lon)]}
          radius={9}
          pathOptions={{
            color: getColor(a.severity),
            fillColor: getColor(a.severity),
            fillOpacity: 0.75,
            weight: 2
          }}
        >
          <Popup>
            <div>
              <strong>Cyber Attack</strong>
              <br />
              IP: {a.ip || "Unknown"}
              <br />
              Severity: {a.severity || "Unknown"}
              <br />
              Attack: {a.attackType || a.prediction || "Unknown"}
              <br />
              Location: {a.country || "Unknown"}
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
