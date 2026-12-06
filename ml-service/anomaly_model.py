import joblib
import pandas as pd

# -----------------------------
# Load ML Model
# -----------------------------
model = joblib.load("model.pkl")

# Load feature names
feature_columns = joblib.load("feature_columns.pkl")

# Load label encoders
label_encoders = joblib.load("label_encoders.pkl")


def detect_anomaly(data):
    """
    Predict whether network traffic is SAFE or MALICIOUS.

    Input:
    {
        "dur": 1,
        "proto": "tcp",
        "service": "http",
        ...
    }
    """

    try:

        row = {}

        for feature in feature_columns:

            value = data.get(feature, 0)

            # Encode categorical values exactly like training
            if feature in label_encoders:

                encoder = label_encoders[feature]

                try:
                    value = encoder.transform([str(value)])[0]
                except:
                    value = 0

            row[feature] = value

        df = pd.DataFrame([row])

        prediction = model.predict(df)[0]

        confidence = 0

        if hasattr(model, "predict_proba"):
            confidence = float(max(model.predict_proba(df)[0]))

        if prediction == 1:

            risk = int(confidence * 100)

            if risk < 70:
                risk = 70

            return {
                "prediction": "MALICIOUS",
                "riskScore": risk,
                "riskLevel": "HIGH"
            }

        else:

            risk = int((1 - confidence) * 40)

            return {
                "prediction": "SAFE",
                "riskScore": risk,
                "riskLevel": "SAFE"
            }

    except Exception as e:

        return {
            "prediction": "ERROR",
            "riskScore": 0,
            "riskLevel": str(e)
        }