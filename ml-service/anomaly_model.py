import joblib
import numpy as np

# Load trained model
model = joblib.load("model.pkl")


def detect_anomaly(features):
    """
    features = [packet_size, duration, ports, flags]
    """

    try:
        arr = np.array(features, dtype=float).reshape(1, -1)

        prediction = model.predict(arr)[0]

        confidence = None
        if hasattr(model, "predict_proba"):
            confidence = float(np.max(model.predict_proba(arr)))

        return {
            "prediction": "MALICIOUS" if prediction == 1 else "SAFE",
            "confidence": confidence,
            "risk": "HIGH" if prediction == 1 else "LOW"
        }

    except Exception as e:
        return {
            "prediction": "ERROR",
            "confidence": 0,
            "risk": str(e)
        }