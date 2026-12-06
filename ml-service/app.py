import os
import sys
import json
import csv
import io
import uuid
from datetime import datetime, timezone
from threading import Lock

from flask import Flask, request, jsonify, Response
from flask_cors import CORS
from flask_socketio import SocketIO

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(BASE_DIR)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from anomaly_model import detect_anomaly
from co_pilot import analyze_incident

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "soc-local-dev-key")

CORS(app, resources={r"/api/*": {"origins": "*"}, r"/": {"origins": "*"}})

socketio = SocketIO(
    app,
    cors_allowed_origins="*",
    async_mode="threading"
)

EVENTS_FILE = os.path.join(BASE_DIR, "soc_events.json")
events_lock = Lock()
MAX_EVENTS = 1000


def load_events():
    if not os.path.exists(EVENTS_FILE):
        return []
    try:
        with open(EVENTS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except Exception:
        return []


events = load_events()


def save_events():
    with events_lock:
        with open(EVENTS_FILE, "w", encoding="utf-8") as f:
            json.dump(events[-MAX_EVENTS:], f, indent=2)


def add_event(prediction, source_data):
    event = {
        "id": str(uuid.uuid4()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "prediction": prediction.get("prediction", "ERROR"),
        "riskScore": int(prediction.get("riskScore", 0)),
        "riskLevel": prediction.get("riskLevel", "UNKNOWN"),
        "sourceIp": source_data.get("ip") or source_data.get("srcip") or "",
        "message": (
            "Malicious traffic detected by the ML model"
            if prediction.get("prediction") == "MALICIOUS"
            else "Traffic classified as safe by the ML model"
        ),
        "lat": source_data.get("lat"),
        "lon": source_data.get("lon"),
        "country": source_data.get("country", "")
    }

    with events_lock:
        events.append(event)
        del events[:-MAX_EVENTS]
        save_events()

    # Send only actual model prediction events.
    socketio.emit("threat_alert", event)
    return event


@app.get("/")
def home():
    return jsonify({
        "project": "Enterprise SOC Cyber Threat Detection",
        "status": "running",
        "model": "existing trained model",
        "api": "v1"
    })


@app.get("/api/health")
def health():
    return jsonify({
        "status": "online",
        "model_loaded": True,
        "stored_events": len(events)
    })


@app.post("/anomaly-detect")
@app.post("/api/anomaly-detect")
def anomaly_detect():
    try:
        data = request.get_json(silent=True) or {}

        if not isinstance(data, dict):
            return jsonify({"error": "Request body must be a JSON object"}), 400

        result = detect_anomaly(data)

        if result.get("prediction") == "ERROR":
            return jsonify(result), 500

        event = add_event(result, data)
        return jsonify({**result, "event": event})

    except Exception as exc:
        app.logger.exception("Prediction failed")
        return jsonify({"error": str(exc)}), 500


@app.get("/api/events")
def get_events():
    limit = request.args.get("limit", 100, type=int)
    limit = max(1, min(limit, 500))
    return jsonify(list(reversed(events[-limit:])))


@app.get("/api/stats")
def get_stats():
    total = len(events)
    malicious = sum(1 for e in events if e.get("prediction") == "MALICIOUS")
    safe = sum(1 for e in events if e.get("prediction") == "SAFE")
    high = sum(1 for e in events if e.get("riskLevel") == "HIGH")

    timeline = []
    for event in events[-20:]:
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


@app.get("/api/geo-attacks")
def geo_attacks():
    # Coordinates are shown only when supplied with a real prediction.
    located = [
        e for e in events
        if isinstance(e.get("lat"), (int, float))
        and isinstance(e.get("lon"), (int, float))
        and -90 <= e["lat"] <= 90
        and -180 <= e["lon"] <= 180
    ]
    return jsonify(list(reversed(located[-200:])))


@app.get("/api/attack-flow")
def attack_flow():
    nodes = []
    edges = []
    seen = {}

    for event in events[-100:]:
        ip = event.get("sourceIp")
        if not ip:
            continue

        if ip not in seen:
            seen[ip] = {
                "id": ip,
                "label": ip,
                "group": event.get("prediction", "UNKNOWN"),
                "riskScore": event.get("riskScore", 0)
            }
            nodes.append(seen[ip])

    # Connect repeated observations of the same source IP.
    by_ip = {}
    for event in events[-100:]:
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

    return jsonify({"nodes": nodes, "edges": edges})


@app.post("/api/copilot")
@app.post("/copilot")
def copilot():
    try:
        body = request.get_json(silent=True) or {}
        question = str(body.get("question", "")).strip()

        latest = events[-1] if events else None
        if latest:
            prediction = {
                "prediction": latest.get("prediction", "SAFE"),
                "riskScore": latest.get("riskScore", 0),
                "riskLevel": latest.get("riskLevel", "SAFE")
            }
        else:
            prediction = {
                "prediction": "NO_DATA",
                "riskScore": 0,
                "riskLevel": "NO_DATA"
            }

        if not question:
            return jsonify({"error": "Please enter a question"}), 400

        if prediction["prediction"] == "NO_DATA":
            return jsonify({
                "summary": "No prediction records are available yet.",
                "reason": "Run an anomaly detection first so the Copilot has an actual model result to explain.",
                "recommendation": ["Submit network traffic features to AI Anomaly Detection."],
                "question": question
            })

        result = analyze_incident(prediction, question=None)

        return jsonify({
            **result,
            "question": question,
            "context": "Latest stored ML prediction",
            "note": "This assistant explains the latest model result; it is not an external LLM."
        })

    except Exception as exc:
        app.logger.exception("Copilot failed")
        return jsonify({"error": str(exc)}), 500


@app.get("/api/report.csv")
def download_report():
    output = io.StringIO()
    writer = csv.DictWriter(
        output,
        fieldnames=[
            "timestamp", "sourceIp", "prediction",
            "riskScore", "riskLevel", "message", "country", "lat", "lon"
        ]
    )
    writer.writeheader()

    for event in events:
        writer.writerow({
            key: event.get(key, "")
            for key in writer.fieldnames
        })

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=soc_incident_report.csv"}
    )


@app.post("/api/analyze-csv")
def analyze_csv():
    try:
        body = request.get_json(silent=True) or {}
        rows = body.get("rows", [])

        if not isinstance(rows, list) or not rows:
            return jsonify({"error": "No CSV rows received"}), 400

        if len(rows) > 5000:
            return jsonify({"error": "Maximum 5000 rows per request"}), 400

        results = []
        safe = 0
        malicious = 0

        for row in rows:
            if not isinstance(row, dict):
                continue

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
        return jsonify({"error": str(exc)}), 500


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
