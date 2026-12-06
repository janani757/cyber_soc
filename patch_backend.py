from pathlib import Path

path = Path("ml-service/app.py")
source = path.read_text(encoding="utf-8")

source = source.replace(
    "import io\n",
    "import io\nimport ipaddress\n",
    1
)

source = source.replace(
    "from anomaly_model import detect_anomaly\n",
    "from anomaly_model import detect_anomaly\nfrom six_feature_model import detect_six_feature_anomaly\n",
    1
)

source = source.replace(
    '"riskLevel": prediction.get("riskLevel", "UNKNOWN"),',
    '"riskLevel": prediction.get("riskLevel", "UNKNOWN"),\n        "attackType": prediction.get("attackType", "N/A"),',
    1
)

start = source.index('@app.post("/anomaly-detect")')
end = source.index('\n\n@app.get("/api/events")', start)

new_route = '''@app.post("/anomaly-detect")
@app.post("/api/anomaly-detect")
def anomaly_detect():
    try:
        data = request.get_json(silent=True) or {}

        if not isinstance(data, dict):
            return jsonify({"error": "Request body must be a JSON object"}), 400

        source_ip = str(data.get("ip", "")).strip()

        if not source_ip:
            return jsonify({"error": "Source IP address is required"}), 400

        try:
            ipaddress.ip_address(source_ip)
        except ValueError:
            return jsonify({"error": "Enter a valid IPv4 or IPv6 address"}), 400

        result = detect_six_feature_anomaly(data)
        event = add_event(result, {**data, "ip": source_ip})

        return jsonify({**result, "event": event})

    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        app.logger.exception("Prediction failed")
        return jsonify({"error": str(exc)}), 500
'''

source = source[:start] + new_route + source[end:]
path.write_text(source, encoding="utf-8")
print("Backend updated successfully.")
