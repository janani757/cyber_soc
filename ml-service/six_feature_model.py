import os
import math
import joblib
import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

FEATURES = joblib.load(
    os.path.join(BASE_DIR, "six_feature_columns.pkl")
)

binary_model = joblib.load(
    os.path.join(BASE_DIR, "six_feature_binary_candidate_2.pkl")
)

attack_model = joblib.load(
    os.path.join(BASE_DIR, "six_feature_attack_candidate_1.pkl")
)


def detect_six_feature_anomaly(data):
    values = {}

    for feature in FEATURES:
        if feature not in data:
            raise ValueError(f"Missing feature: {feature}")

        try:
            value = float(data[feature])
        except (TypeError, ValueError):
            raise ValueError(f"{feature} must be a number")

        if not math.isfinite(value):
            raise ValueError(f"{feature} must be a finite number")

        values[feature] = value

    frame = pd.DataFrame([values], columns=FEATURES)

    prediction = int(binary_model.predict(frame)[0])
    probabilities = binary_model.predict_proba(frame)[0]

    classes = list(binary_model.named_steps["classifier"].classes_)
    malicious_index = classes.index(1)

    risk_score = round(
        float(probabilities[malicious_index]) * 100
    )

    if prediction == 1:
        attack_type = str(attack_model.predict(frame)[0])
        attack_probabilities = attack_model.predict_proba(frame)[0]

        attack_confidence = round(
            float(max(attack_probabilities)) * 100, 2
        )

        risk_level = "HIGH" if risk_score >= 70 else "MEDIUM"
        status = "MALICIOUS"
    else:
        attack_type = "N/A"
        attack_confidence = 0
        risk_level = "SAFE"
        status = "SAFE"

    return {
        "prediction": status,
        "riskScore": risk_score,
        "riskLevel": risk_level,
        "attackType": attack_type,
        "attackTypeConfidence": attack_confidence
    }
