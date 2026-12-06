
import React, { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

import API from "./services/api";
import AnomalyDetector from "./components/anomaly_detector";
import ChatCopilot from "./components/chat_copilot";
import AttackGraph from "./components/attack_graph";

const SOCKET_URL = API.defaults.baseURL;

const navigation = [
  { id: "overview", icon: "◈", label: "Overview" },
  { id: "threats", icon: "⌁", label: "Live Threats" },
  { id: "map", icon: "◎", label: "Global Attack Map" },
  { id: "analytics", icon: "▥", label: "Threat Analytics" },
  { id: "anomaly", icon: "⌘", label: "AI Anomaly Lab" },
  { id: "flow", icon: "⌬", label: "Attack Flow" },
  { id: "copilot", icon: "✦", label: "SOC Copilot" },
  { id: "reports", icon: "▤", label: "Reports" }
];

// --------------------------------------------------
// EVENT NORMALIZATION
// --------------------------------------------------

function normalizeEvent(event) {
  return {
    ...event,
    ip:
      event.ip ||
      event.sourceIp ||
      event.srcip ||
      "Source IP unavailable",

    severity:
      event.severity ||
      event.riskLevel ||
      (event.prediction === "MALICIOUS" ? "HIGH" : "SAFE"),

    riskScore: Number(event.riskScore ?? event.score ?? 0),

    message:
      event.message ||
      event.prediction ||
      "Network event",

    receivedAt:
      event.receivedAt ||
      event.timestamp ||
      new Date().toISOString()
  };
}

function getSeverity(alert) {
  return String(
    alert?.severity ||
    alert?.riskLevel ||
    alert?.status ||
    (alert?.prediction === "MALICIOUS" ? "HIGH" : "SAFE")
  ).toUpperCase();
}

function getRisk(alert) {
  return Number(alert?.riskScore ?? alert?.score ?? 0);
}

// --------------------------------------------------
// GEOLOCATION VALIDATION
// --------------------------------------------------

function getCoordinates(event) {
  const rawLat = event.lat ?? event.latitude;
  const rawLon =
    event.lon ??
    event.lng ??
    event.longitude;

  if (
    rawLat === null ||
    rawLat === undefined ||
    rawLat === "" ||
    rawLon === null ||
    rawLon === undefined ||
    rawLon === ""
  ) {
    return null;
  }

  const lat = Number(rawLat);
  const lon = Number(rawLon);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180 ||
    (lat === 0 && lon === 0)
  ) {
    return null;
  }

  return { lat, lon };
}

function hasCoordinates(event) {
  return getCoordinates(event) !== null;
}

// --------------------------------------------------
// MAP MARKER COLORS
// --------------------------------------------------

function getMarkerColor(severity) {
  const value = String(severity || "").toUpperCase();

  if (value.includes("CRITICAL") || value.includes("HIGH")) {
    return "#ff315a";
  }

  if (value.includes("MEDIUM")) {
    return "#ff9f43";
  }

  if (value.includes("LOW")) {
    return "#35e6ff";
  }

  if (value.includes("SAFE")) {
    return "#32d583";
  }

  return "#b47cff";
}

// --------------------------------------------------
// AUTOMATIC MAP ZOOM
// --------------------------------------------------

function MapController({ events }) {
  const map = useMap();

  useEffect(() => {
    if (!events.length) {
      map.setView([20, 0], 2, {
        animate: true
      });
      return;
    }

    const indiaEvents = events.filter((event) => {
      const coordinates = getCoordinates(event);

      if (!coordinates) return false;

      const country = String(event.country || "").toLowerCase();

      const isIndiaByCountry =
        country === "india" ||
        country.includes("india");

      const isIndiaByCoordinates =
        coordinates.lat >= 6 &&
        coordinates.lat <= 37 &&
        coordinates.lon >= 68 &&
        coordinates.lon <= 98;

      return isIndiaByCountry || isIndiaByCoordinates;
    });

    // If an Indian attack exists, focus on India.
    const eventsToFocus =
      indiaEvents.length > 0
        ? indiaEvents
        : events;

    const bounds = eventsToFocus
      .map((event) => {
        const coordinates = getCoordinates(event);

        return coordinates
          ? [coordinates.lat, coordinates.lon]
          : null;
      })
      .filter(Boolean);

    if (bounds.length === 1) {
      map.setView(bounds[0], indiaEvents.length ? 5 : 4, {
        animate: true
      });
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, {
        padding: [45, 45],
        maxZoom: indiaEvents.length ? 5 : 4,
        animate: true
      });
    }
  }, [events, map]);

  return null;
}

// --------------------------------------------------
// WORLD ATTACK MAP
// --------------------------------------------------

function WorldMap({ alerts = [] }) {
  const mappedEvents = alerts.filter(hasCoordinates);

  return (
    <div className="map-shell">
      <div className="map-topline">
        <div>
          <span className="eyebrow">GLOBAL INTELLIGENCE</span>
          <h2>World Threat Radar</h2>
          <p>Real geographic map · IP-based approximate locations</p>
        </div>

        <span className="map-live">
          <i /> MAP ONLINE
        </span>
      </div>

      <div className="map-frame">
        <MapContainer
          center={[20, 0]}
          zoom={2}
          minZoom={2}
          maxZoom={18}
          scrollWheelZoom={true}
          worldCopyJump={true}
          style={{
            height: "100%",
            width: "100%"
          }}
        >
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapController events={mappedEvents} />

          {mappedEvents.map((event, index) => {
            const coordinates = getCoordinates(event);
            const severity = getSeverity(event);
            const color = getMarkerColor(severity);

            return (
              <CircleMarker
                key={event.id || index}
                center={[
                  coordinates.lat,
                  coordinates.lon
                ]}
                radius={9}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: 0.85,
                  weight: 2
                }}
              >
                <Popup>
                  <div>
                    <strong>
                      {event.country || "Geo-located event"}
                    </strong>

                    <br />

                    IP: {event.ip}

                    <br />

                    Prediction: {event.prediction || "Unknown"}

                    <br />

                    Severity: {severity}

                    <br />

                    Risk Score: {getRisk(event)}

                    <br />

                    Attack Type: {event.attackType || "Unknown"}

                    <br />

                    Coordinates: {coordinates.lat.toFixed(4)},{" "}
                    {coordinates.lon.toFixed(4)}
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>

        <div className="radar-sweep" />

        <div className="map-corner map-corner-tl" />
        <div className="map-corner map-corner-tr" />
        <div className="map-corner map-corner-bl" />
        <div className="map-corner map-corner-br" />

        <div className="map-overlay-label">
          <span className="radar-dot" />
          GEO INTELLIGENCE ACTIVE
        </div>

        <div className="map-coordinate-count">
          {mappedEvents.length} GEO-LOCATED EVENTS
        </div>
      </div>

      <div className="map-footer">
        <span>
          <i
            className="legend-dot"
            style={{ background: "#ff315a" }}
          />
          High
        </span>

        <span>
          <i
            className="legend-dot"
            style={{ background: "#ff9f43" }}
          />
          Medium
        </span>

        <span>
          <i
            className="legend-dot"
            style={{ background: "#35e6ff" }}
          />
          Low
        </span>

        <span>
          <i
            className="legend-dot"
            style={{ background: "#32d583" }}
          />
          Safe
        </span>

        <span className="map-note">
          {mappedEvents.length === 0
            ? "Waiting for events with valid coordinates"
            : "Showing supplied event coordinates"}
        </span>
      </div>
    </div>
  );
}

// --------------------------------------------------
// THREAT ITEM
// --------------------------------------------------

function ThreatItem({ alert, index }) {
  const severity = getSeverity(alert);
  const risk = getRisk(alert);

  const severityClass =
    severity.includes("HIGH") ||
    severity.includes("CRITICAL")
      ? "danger"
      : severity.includes("MEDIUM")
      ? "warning"
      : "safe";

  return (
    <div
      className="threat-row"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <div className={`threat-icon ${severityClass}`}>
        ⌁
      </div>

      <div className="threat-details">
        <strong>
          {alert.message || "Network event received"}
        </strong>

        <span>
          {alert.ip || "Source IP unavailable"}
        </span>
      </div>

      <span className={`severity-pill ${severityClass}`}>
        {severity}
      </span>

      <div className="risk-number">
        {risk}
      </div>
    </div>
  );
}

// --------------------------------------------------
// MAIN APP
// --------------------------------------------------

function App() {
  const [active, setActive] = useState("overview");
  const [alerts, setAlerts] = useState([]);
  const [connected, setConnected] = useState(false);
  const [clock, setClock] = useState(new Date());
  const [stats, setStats] = useState(null);
  const [apiError, setApiError] = useState("");

  // ----------------------------------------------
  // BACKEND EVENTS AND SOCKET CONNECTION
  // ----------------------------------------------

  useEffect(() => {
    let mounted = true;

    const loadEvents = async () => {
      try {
        const response = await API.get("/api/events?limit=100");

        if (
          !mounted ||
          !Array.isArray(response.data)
        ) {
          return;
        }

        setAlerts(response.data.map(normalizeEvent));
        setApiError("");
      } catch (error) {
        if (mounted) {
          setApiError(
            "Unable to load stored events from backend."
          );
        }
      }
    };

    const loadStats = async () => {
      try {
        const response = await API.get("/api/stats");

        if (mounted) {
          setStats(response.data);
        }
      } catch (error) {
        if (mounted) {
          setStats(null);
        }
      }
    };

    loadEvents();
    loadStats();

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000
    });

    socket.on("connect", () => {
      if (mounted) setConnected(true);
    });

    socket.on("disconnect", () => {
      if (mounted) setConnected(false);
    });

    socket.on("connect_error", () => {
      if (mounted) setConnected(false);
    });

    socket.on("threat_alert", (data) => {
      const event = normalizeEvent(data);

      if (!mounted) return;

      setAlerts((previous) => {
        if (
          event.id &&
          previous.some((item) => item.id === event.id)
        ) {
          return previous;
        }

        return [event, ...previous].slice(0, 100);
      });
    });

    const refresh = setInterval(() => {
      loadEvents();
      loadStats();
    }, 15000);

    return () => {
      mounted = false;
      clearInterval(refresh);
      socket.disconnect();
    };
  }, []);

  // ----------------------------------------------
  // SYSTEM CLOCK
  // ----------------------------------------------

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // ----------------------------------------------
  // DASHBOARD STATISTICS
  // ----------------------------------------------

  const highRisk = stats
    ? Number(stats.highRisk || 0)
    : alerts.filter((a) => {
        const severity = getSeverity(a);

        return (
          severity.includes("HIGH") ||
          severity.includes("CRITICAL")
        );
      }).length;

  const mediumRisk = alerts.filter((a) =>
    getSeverity(a).includes("MEDIUM")
  ).length;

  const geoCount = alerts.filter(hasCoordinates).length;

  const totalEvents = stats
    ? Number(stats.total || 0)
    : alerts.length;

  const analytics = useMemo(
    () => [
      {
        label: "Malicious",
        value: Number(stats?.malicious || 0),
        color: "pink"
      },
      {
        label: "Safe",
        value: Number(stats?.safe || 0),
        color: "cyan"
      },
      {
        label: "High Risk",
        value: Number(stats?.highRisk || 0),
        color: "orange"
      }
    ],
    [stats]
  );

  // ----------------------------------------------
  // CSV REPORT EXPORT
  // ----------------------------------------------

  const exportReport = async () => {
    try {
      const response = await API.get("/api/report.csv", {
        responseType: "blob"
      });

      const blob = new Blob(
        [response.data],
        { type: "text/csv;charset=utf-8;" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "SOC_Incident_Report.csv";

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch (error) {
      alert(
        "Report download failed. Please check backend connection."
      );
    }
  };

  const currentTitle =
    navigation.find((item) => item.id === active)?.label ||
    "Overview";

  // ----------------------------------------------
  // PAGE CONTENT
  // ----------------------------------------------

  const renderContent = () => {
    switch (active) {
      case "threats":
        return (
          <section className="panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">NETWORK WATCH</span>
                <h2>Live Threat Feed</h2>
                <p>
                  Stored and incoming ML prediction events.
                </p>
              </div>

              <span className="count-chip">
                {alerts.length} EVENTS
              </span>
            </div>

            <div className="threat-list">
              {alerts.length ? (
                alerts.map((a, i) => (
                  <ThreatItem
                    key={a.id || i}
                    alert={a}
                    index={i}
                  />
                ))
              ) : (
                <EmptyState
                  text="No stored events yet. Run an anomaly check to create one."
                />
              )}
            </div>
          </section>
        );

      case "map":
        return <WorldMap alerts={alerts} />;

      case "analytics":
        return (
          <section className="panel">
            <span className="eyebrow">
              SIGNAL BREAKDOWN
            </span>

            <h2>Threat Analytics</h2>

            <p className="muted">
              Statistics from the backend event store.
            </p>

            <div className="analytics-grid">
              {analytics.map((item) => (
                <div
                  className="analytics-card"
                  key={item.label}
                >
                  <span>{item.label} events</span>

                  <strong>{item.value}</strong>

                  <div className="bar-track">
                    <div
                      className={`bar-fill ${item.color}`}
                      style={{
                        width: `${
                          totalEvents
                            ? Math.min(
                                100,
                                (item.value / totalEvents) * 100
                              )
                            : 0
                        }%`
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="analytics-foot">
              Total stored events:{" "}
              <strong>{totalEvents}</strong>
            </div>

            <div className="threat-list">
              <h3>Recent prediction timeline</h3>

              {(stats?.timeline || []).length ? (
                stats.timeline
                  .slice()
                  .reverse()
                  .map((item, index) => (
                    <div
                      className="threat-row"
                      key={`${item.time}-${index}`}
                    >
                      <div className="threat-details">
                        <strong>
                          {item.prediction}
                        </strong>

                        <span>{item.time}</span>
                      </div>

                      <div className="risk-number">
                        {item.risk}
                      </div>
                    </div>
                  ))
              ) : (
                <EmptyState
                  text="No analytics timeline available yet."
                />
              )}
            </div>
          </section>
        );

      case "anomaly":
        return (
          <div className="component-panel">
            <AnomalyDetector />
          </div>
        );

      case "flow":
        return (
          <div className="component-panel">
            <AttackGraph />
          </div>
        );

      case "copilot":
        return (
          <div className="component-panel">
            <ChatCopilot />
          </div>
        );

      case "reports":
        return (
          <section className="panel report-panel">
            <span className="eyebrow">
              INTELLIGENCE EXPORT
            </span>

            <h2>Your SOC Report Room</h2>

            <p className="muted">
              Download the complete stored backend incident report.
            </p>

            <div className="report-summary">
              <div>
                <span>Events captured</span>
                <strong>{totalEvents}</strong>
              </div>

              <div>
                <span>High severity</span>
                <strong>{highRisk}</strong>
              </div>

              <div>
                <span>Geo-located</span>
                <strong>{geoCount}</strong>
              </div>
            </div>

            <button
              className="primary-button"
              onClick={exportReport}
            >
              ↓ Download CSV Report
            </button>

            <p className="tiny-note">
              Report is generated from the backend event store.
            </p>
          </section>
        );

      default:
        return (
          <>
            <section className="welcome-banner">
              <div className="welcome-copy">
                <span className="eyebrow">
                  YOUR DIGITAL DEFENCE HQ
                </span>

                <h1>
                  Stay Sharp.
                  <br />
                  <span>Stay Secure.</span>
                </h1>

                <p>
                  Your security universe, one powerful command centre.
                  Keep an eye on every signal.
                </p>

                <button
                  className="banner-button"
                  onClick={() => setActive("threats")}
                >
                  Explore Threat Feed <span>→</span>
                </button>
              </div>

              <div className="orbital-art">
                <div className="orbit orbit-one" />
                <div className="orbit orbit-two" />
                <div className="orbit orbit-three" />

                <div className="orb-core">✦</div>

                <span className="orbit-tag tag-one">
                  AI WATCH
                </span>

                <span className="orbit-tag tag-two">
                  SOC LIVE
                </span>
              </div>

              <div className="banner-glow" />
            </section>

            <section className="stats-grid">
              <StatCard
                icon="⌁"
                label="Events Spotted"
                value={totalEvents}
                tone="blue"
                note="Backend stored events"
              />

              <StatCard
                icon="⚡"
                label="High-Risk Signals"
                value={highRisk}
                tone="pink"
                note="High severity"
              />

              <StatCard
                icon="◉"
                label="Medium Signals"
                value={mediumRisk}
                tone="orange"
                note="Medium severity"
              />

              <StatCard
                icon="◎"
                label="Geo-Located"
                value={geoCount}
                tone="purple"
                note="Valid coordinates only"
              />
            </section>

            <div className="dashboard-grid">
              <div className="wide-column">
                <WorldMap alerts={alerts} />
              </div>

              <div className="side-column">
                <section className="panel mini-feed">
                  <div className="section-heading compact">
                    <div>
                      <span className="eyebrow">
                        LIVE SIGNALS
                      </span>

                      <h2>Threat Pulse</h2>
                    </div>

                    <span className="pulse-live">
                      LIVE
                    </span>
                  </div>

                  {alerts.length ? (
                    alerts.slice(0, 5).map((a, i) => (
                      <ThreatItem
                        key={a.id || i}
                        alert={a}
                        index={i}
                      />
                    ))
                  ) : (
                    <EmptyState
                      text="No events received yet. Run an ML prediction to begin."
                    />
                  )}

                  <button
                    className="text-button"
                    onClick={() => setActive("threats")}
                  >
                    View all events →
                  </button>
                </section>
              </div>
            </div>

            <section className="panel bottom-panel">
              <div>
                <span className="eyebrow">
                  YOUR NEXT MOVE
                </span>

                <h2>Ready to investigate?</h2>

                <p>
                  Run an ML anomaly check or ask your SOC Copilot
                  to explain a threat.
                </p>
              </div>

              <div className="quick-actions">
                <button onClick={() => setActive("anomaly")}>
                  ⌘ AI Anomaly Lab
                </button>

                <button onClick={() => setActive("copilot")}>
                  ✦ Ask SOC Copilot
                </button>

                <button onClick={() => setActive("reports")}>
                  ▤ Export Report
                </button>
              </div>
            </section>
          </>
        );
    }
  };

  // ----------------------------------------------
  // MAIN LAYOUT
  // ----------------------------------------------

  return (
    <div className="soc-app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            N<span>✦</span>
          </div>

          <div>
            <strong>
              NEXUS<span>SOC</span>
            </strong>

            <small>SECURITY COMMAND</small>
          </div>
        </div>

        <div className="side-label">
          WORKSPACE
        </div>

        <nav className="side-nav">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${
                active === item.id ? "active" : ""
              }`}
              onClick={() => setActive(item.id)}
            >
              <span className="nav-icon">
                {item.icon}
              </span>

              <span>{item.label}</span>

              {active === item.id && (
                <i className="nav-active-dot" />
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="shield-art">✧</div>

          <strong>Defence mode</strong>

          <span>Eyes open. Always.</span>

          <div className="sidebar-status">
            <i
              className={
                connected ? "status-green" : "status-red"
              }
            />

            {connected
              ? "Backend connected"
              : "Backend reconnecting"}
          </div>

          <small className="version">
            NEXUS SOC · UI EDITION 2.0
          </small>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>COMMAND CENTRE</span>
            <b>/</b>
            {currentTitle}
          </div>

          <div className="topbar-right">
            <div className="system-clock">
              <span>
                {clock.toLocaleDateString()}
              </span>

              <strong>
                {clock.toLocaleTimeString()}
              </strong>
            </div>

            <div
              className={`connection-pill ${
                connected ? "online" : "offline"
              }`}
            >
              <i />

              {connected
                ? "SYSTEM ONLINE"
                : "RECONNECTING"}
            </div>

            <div className="avatar">N</div>
          </div>
        </header>

        <div className="content-area">
          <div className="page-heading">
            <div>
              <span className="eyebrow">
                NEXUS SECURITY OPERATIONS
              </span>

              <h2>{currentTitle}</h2>
            </div>

            <div className="heading-date">
              <span className="heading-spark">✦</span>
              <span>Think smart. Defend smarter.</span>
            </div>
          </div>

          {apiError && (
            <p className="tiny-note">
              {apiError}
            </p>
          )}

          {renderContent()}

          <footer className="app-footer">
            <span>✦ NEXUS SOC</span>

            <span>
              Built for curious minds and serious defence.
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}

// --------------------------------------------------
// STAT CARD
// --------------------------------------------------

function StatCard({ icon, label, value, tone, note }) {
  return (
    <div className={`stat-card ${tone}`}>
      <div className="stat-top">
        <span>{label}</span>
        <div className="stat-icon">{icon}</div>
      </div>

      <strong className="stat-value">
        {value}
      </strong>

      <span className="stat-note">
        {note}
      </span>

      <div className="stat-decoration" />
    </div>
  );
}

// --------------------------------------------------
// EMPTY STATE
// --------------------------------------------------

function EmptyState({ text }) {
  return (
    <div className="empty-state">
      <span>⌁</span>
      <p>{text}</p>
    </div>
  );
}

export default App;
