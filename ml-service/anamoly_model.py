import pickle
import numpy as np

# Load trained ML model
with open("model.pkl", "rb") as f:
    model = pickle.load(f)


def detect_anomaly(features):
    """
    features = [packet_size, duration, ports, flags]
    """

    try:
        arr = np.array(features, dtype=float).reshape(1, -1)

        prediction = model.predict(arr)[0]

        confidence = None

        if hasattr(model, "predict_proba"):
            confidence = float(max(model.predict_proba(arr)[0]))

        return {
            "prediction": "MALICIOUS" if prediction == 1 else "SAFE",
            "confidence": confidence,
            "is_anomaly": prediction == 1,
            "risk": "HIGH" if prediction == 1 else "LOW"
        }

    except Exception as e:
        return {
            "prediction": "ERROR",
            "confidence": None,
            "is_anomaly": False,
            "risk": "UNKNOWN",
            "error": str(e)
        }