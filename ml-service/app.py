
import os
import sys
import json
import csv
import io
import ipaddress
import uuid
import urllib.request
from datetime import datetime, timezone
from threading import RLock

from flask import Flask, request, jsonify, Response
from flask_cors import CORS
from flask_socketio import SocketIO

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(BASE_DIR)

if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from anomaly_model import detect_anomaly
from six_feature_model import detect_six_feature_anomaly
from co_pilot import analyze_incident


# --------------------------------------------------
# APP CONFIGURATION
# --------------------------------------------------

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get(
    "SECRET_KEY", "soc-local-dev-key"
)

CORS(
    app,
    resources={
        r"/api/*": {"origins": "*"},
        r"/": {"origins": "*"}
    }
)

socketio = SocketIO(
    app,
    cors_allowed_origins="*",
    async_mode="threading"
)

EVENTS_FILE = os.path.join(BASE_DIR, "soc_events.json")
MAX_EVENTS = 1000

events_lock = RLock()


# --------------------------------------------------
# EVENT STORAGE
# --------------------------------------------------

def load_events():
    if not os.path.exists(EVENTS_FILE):
        return []

    try:
        with open(EVENTS_FILE, "r", encoding="utf-8") as file:
            data = json.load(file)

        return data[-MAX_EVENTS:] if isinstance(data, list) else []

    except (OSError, json.JSONDecodeError):
        app.logger.exception("Could not load stored events")
        return []


events = load_events()


def save_events():
    """Save events safely using an atomic file replacement."""

    temp_file = EVENTS_FILE + ".tmp"

    with events_lock:
        try:
            with open(temp_file, "w", encoding="utf-8") as file:
                json.dump(events[-MAX_EVENTS:], file, indent=2)

            os.replace(temp_file, EVENTS_FILE)

        except Exception:
            app.logger.exception("Could not save events")

            if os.path.exists(temp_file):
                try:
                    os.remove(temp_file)
                except OSError:
                    pass

            raise


# --------------------------------------------------
# IP GEOLOCATION
# --------------------------------------------------

GEO_CACHE = {}
geo_cache_lock = RLock()


def geolocate_ip(ip):
    """
    Retrieve approximate country and coordinates for a public IP.
    Uses ipwho.is without an API key.
    """

    try:
        address = ipaddress.ip_address(str(ip).strip())

        # Private, reserved and loopback addresses
        # do not have public IP geolocation.
        if not address.is_global:
            return {}

        with geo_cache_lock:
            if ip in GEO_CACHE:
                return GEO_CACHE[ip]

        url = f"https://ipwho.is/{ip}"

        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "NEXUS-SOC/1.0"
            }
        )

        with urllib.request.urlopen(req, timeout=4) as response:
            data = json.loads(
                response.read().decode("utf-8")
            )

        if not data.get("success"):
            return {}

        lat = float(data["latitude"])
        lon = float(data["longitude"])
        country = data.get("country") or ""

        if not (
            -90 <= lat <= 90
            and -180 <= lon <= 180
        ):
            return {}

        result = {
            "country": country,
            "lat": lat,
            "lon": lon
        }

        with geo_cache_lock:
            GEO_CACHE[ip] = result

        return result

    except Exception as exc:
        app.logger.warning(
            "Geolocation unavailable for %s: %s",
            ip,
            exc
        )
        return {}


# --------------------------------------------------
# EVENT CREATION
# --------------------------------------------------

def add_event(prediction, source_data):

    source_ip = (
        source_data.get("ip")
        or source_data.get("srcip")
        or ""
    )

    # Use supplied coordinates if valid.
    lat = None
    lon = None

    try:
        supplied_lat = float(source_data.get("lat"))
        supplied_lon = float(source_data.get("lon"))

        if (
            -90 <= supplied_lat <= 90
            and -180 <= supplied_lon <= 180
        ):
            lat = supplied_lat
            lon = supplied_lon

    except (TypeError, ValueError):
        pass

    # Look up coordinates only when they were not supplied.
    geo = {}

    if lat is None or lon is None:
        if source_ip:
            geo = geolocate_ip(source_ip)

        lat = geo.get("lat")
        lon = geo.get("lon")

    country = (
        source_data.get("country")
        or geo.get("country", "")
    )

    event = {
        "id": str(uuid.uuid4()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "prediction": prediction.get("prediction", "ERROR"),
        "riskScore": int(prediction.get("riskScore", 0)),
        "riskLevel": prediction.get("riskLevel", "UNKNOWN"),
        "attackType": prediction.get("attackType", "N/A"),
        "sourceIp": source_ip,
        "message": (
            "Malicious traffic detected by the ML model"
            if prediction.get("prediction") == "MALICIOUS"
            else "Traffic classified as safe by the ML model"
        ),
        "lat": lat,
        "lon": lon,
        "country": country
    }

    with events_lock:
        events.append(event)
        del events[:-MAX_EVENTS]

        temp_file = EVENTS_FILE + ".tmp"

        try:
            with open(temp_file, "w", encoding="utf-8") as file:
                json.dump(events, file, indent=2)

            os.replace(temp_file, EVENTS_FILE)

        except Exception:
            app.logger.exception("Event storage failed")

            if os.path.exists(temp_file):
                try:
                    os.remove(temp_file)
                except OSError:
                    pass

            raise

    # Background notification.
    try:
        socketio.start_background_task(
            socketio.emit,
            "threat_alert",
            event
        )
    except Exception:
        app.logger.exception("Socket.IO notification failed")

    return event


# --------------------------------------------------
# HOME AND HEALTH
# --------------------------------------------------

@app.get("/")
def home():
    return jsonify({
        "project": "Enterprise SOC Cyber Threat Detection",
        "status": "running",
        "model": "existing trained model",
        "geolocation": "enabled",
        "api": "v1"
    })


@app.get("/api/health")
def health():

    with events_lock:
        event_count = len(events)

    return jsonify({
        "status": "online",
        "model_loaded": True,
        "geolocation": "enabled",
        "stored_events": event_count
    })


# --------------------------------------------------
# SIX-FEATURE ANOMALY DETECTION
# --------------------------------------------------

@app.post("/anomaly-detect")
@app.post("/api/anomaly-detect")
def anomaly_detect():

    try:
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "error": "Request body must be a JSON object"
            }), 400

        source_ip = str(data.get("ip", "")).strip()

        if not source_ip:
            return jsonify({
                "error": "Source IP address is required"
            }), 400

        try:
            ipaddress.ip_address(source_ip)
        except ValueError:
            return jsonify({
                "error": "Enter a valid IPv4 or IPv6 address"
            }), 400

        result = detect_six_feature_anomaly(data)

        event = add_event(
            result,
            {**data, "ip": source_ip}
        )

        return jsonify({
            **result,
            "event": event
        }), 200

    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    except Exception as exc:
        app.logger.exception("Anomaly detection failed")

        return jsonify({
            "error": str(exc)
        }), 500


# --------------------------------------------------
# EVENTS
# --------------------------------------------------

@app.get("/api/events")
def get_events():

    limit = request.args.get("limit", 100, type=int)
    limit = max(1, min(limit, 500))

    with events_lock:
        result = list(reversed(events[-limit:]))

    return jsonify(result)


# --------------------------------------------------
# DASHBOARD STATISTICS
# --------------------------------------------------

@app.get("/api/stats")
def get_stats():

    with events_lock:
        current_events = list(events)

    total = len(current_events)

    malicious = sum(
        1 for event in current_events
        if event.get("prediction") == "MALICIOUS"
    )

    safe = sum(
        1 for event in current_events
        if event.get("prediction") == "SAFE"
    )

    high = sum(
        1 for event in current_events
        if event.get("riskLevel") == "HIGH"
    )

    timeline = []

    for event in current_events[-20:]:
        timeline.append({
            "time": event.get("timestamp", "")[11:19],
            "risk": event.get("riskScore", 0),
            "prediction": event.get("prediction", "")
        })

    return jsonify({
        "total": total,
        "malicious": malicious,
        "safe": safe,
        "highRisk": high,
        "timeline": timeline
    })


# --------------------------------------------------
# GEO ATTACKS
# --------------------------------------------------

@app.get("/api/geo-attacks")
def geo_attacks():

    with events_lock:
        current_events = list(events)

    located = [
        event for event in current_events
        if isinstance(event.get("lat"), (int, float))
        and isinstance(event.get("lon"), (int, float))
        and -90 <= event["lat"] <= 90
        and -180 <= event["lon"] <= 180
    ]

    return jsonify(list(reversed(located[-200:])))


# --------------------------------------------------
# ATTACK FLOW
# --------------------------------------------------

@app.get("/api/attack-flow")
def attack_flow():

    nodes = []
    edges = []
    seen = {}

    with events_lock:
        current_events = list(events[-100:])

    for event in current_events:

        ip = event.get("sourceIp")

        if not ip:
            continue

        if ip not in seen:
            seen[ip] = {
                "id": ip,
                "label": ip,
                "group": event.get("prediction", "UNKNOWN"),
                "riskScore": event.get("riskScore", 0),
                "attackType": event.get("attackType", "N/A")
            }

            nodes.append(seen[ip])

        else:
            seen[ip]["group"] = event.get("prediction", "UNKNOWN")
            seen[ip]["riskScore"] = event.get("riskScore", 0)
            seen[ip]["attackType"] = event.get("attackType", "N/A")

    by_ip = {}

    for event in current_events:
        ip = event.get("sourceIp")

        if ip:
            by_ip.setdefault(ip, []).append(event)

    for ip, records in by_ip.items():

        if len(records) > 1:
            edges.append({
                "from": ip,
                "to": ip,
                "type": "Repeated observation",
                "count": len(records)
            })

    return jsonify({
        "nodes": nodes,
        "edges": edges
    })


# --------------------------------------------------
# AI COPILOT
# --------------------------------------------------

@app.post("/api/copilot")
@app.post("/copilot")
def copilot():

    try:
        body = request.get_json(silent=True) or {}

        question = str(
            body.get("question", "")
        ).strip()

        with events_lock:
            latest = events[-1] if events else None

        if not question:
            return jsonify({
                "error": "Please enter a question"
            }), 400

        if latest is None:
            return jsonify({
                "summary": "No prediction records are available yet.",
                "reason": (
                    "Run an anomaly detection first so the "
                    "Copilot has an actual model result to explain."
                ),
                "recommendation": [
                    "Submit network traffic features to AI Anomaly Detection."
                ],
                "question": question
            })

        prediction = {
            "prediction": latest.get("prediction", "SAFE"),
            "riskScore": latest.get("riskScore", 0),
            "riskLevel": latest.get("riskLevel", "SAFE")
        }

        result = analyze_incident(
            prediction,
            question=None
        )

        return jsonify({
            **result,
            "question": question,
            "context": "Latest stored ML prediction",
            "note": (
                "This assistant explains the latest model result; "
                "it is not an external LLM."
            )
        })

    except Exception as exc:
        app.logger.exception("Copilot failed")

        return jsonify({
            "error": str(exc)
        }), 500


# --------------------------------------------------
# CSV INCIDENT REPORT
# --------------------------------------------------

@app.get("/api/report.csv")
def download_report():

    output = io.StringIO()

    writer = csv.DictWriter(
        output,
        fieldnames=[
            "timestamp",
            "sourceIp",
            "prediction",
            "riskScore",
            "riskLevel",
            "message",
            "country",
            "lat",
            "lon"
        ]
    )

    writer.writeheader()

    with events_lock:
        current_events = list(events)

    for event in current_events:
        writer.writerow({
            key: event.get(key, "")
            for key in writer.fieldnames
        })

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={
            "Content-Disposition":
            "attachment; filename=soc_incident_report.csv"
        }
    )


# --------------------------------------------------
# EXISTING 43-FEATURE CSV ANALYSIS
# --------------------------------------------------

@app.post("/api/analyze-csv")
def analyze_csv():

    try:
        body = request.get_json(silent=True) or {}

        rows = body.get("rows", [])

        if not isinstance(rows, list) or not rows:
            return jsonify({
                "error": "No CSV rows received"
            }), 400

        if len(rows) > 5000:
            return jsonify({
                "error": "Maximum 5000 rows per request"
            }), 400

        results = []
        safe = 0
        malicious = 0

        for row in rows:

            if not isinstance(row, dict):
                continue

            # Preserve the original 43-feature model.
            prediction = detect_anomaly(row)

            if prediction.get("prediction") == "ERROR":
                continue

            add_event(prediction, row)

            results.append(prediction)

            if prediction.get("prediction") == "SAFE":
                safe += 1

            elif prediction.get("prediction") == "MALICIOUS":
                malicious += 1

        return jsonify({
            "totalRecords": len(results),
            "safe": safe,
            "malicious": malicious,
            "results": results
        })

    except Exception as exc:
        app.logger.exception("CSV analysis failed")

        return jsonify({
            "error": str(exc)
        }), 500


# --------------------------------------------------
# START SERVER
# --------------------------------------------------

if __name__ == "__main__":

    port = int(os.environ.get("PORT", 8000))

    print("SOC API starting on port", port)

    socketio.run(
        app,
        host="0.0.0.0",
        port=port,
        debug=False,
        use_reloader=False
    )
