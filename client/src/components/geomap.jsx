import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import axios from "axios";

export default function GeoMap() {
  const [data, setData] = useState([]);

  useEffect(() => {
    const load = async () => {
      const res = await axios.get("https://cyber-soc-1.onrender.com/geo-attacks");
      setData(res.data);
    };

    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="card">
      <h2>🌍 Live Attack Map</h2>

      <MapContainer center={[20, 78]} zoom={3} style={{ height: "400px" }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {data.map((d, i) => (
          <Marker key={i} position={[d.lat, d.lon]}>
            <Popup>
              IP: {d.ip} <br />
              Score: {d.score}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}