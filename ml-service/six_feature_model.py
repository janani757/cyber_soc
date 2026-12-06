
import os
import re
import joblib
import math
import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def reconstruct_model(filename):
    """
    Reconstruct a large model from GitHub chunks.
    Original model file is created inside ml-service.
    """

    model_path = os.path.join(BASE_DIR, filename)
    chunks_dir = model_path + ".chunks"

    if not os.path.isdir(chunks_dir):
        raise FileNotFoundError(
            f"Model chunks directory not found: {chunks_dir}"
        )

    chunk_files = []

    for name in os.listdir(chunks_dir):
        match = re.fullmatch(r"part(\d+)\.bin", name)

        if match:
            chunk_files.append((int(match.group(1)), name))

    chunk_files.sort(key=lambda item: item[0])

    if not chunk_files:
        raise FileNotFoundError(
            f"No model chunks found in {chunks_dir}"
        )

    expected_parts = list(range(1, len(chunk_files) + 1))
    actual_parts = [number for number, _ in chunk_files]

    if actual_parts != expected_parts:
        raise RuntimeError(
            f"Missing or incorrectly numbered chunks for {filename}"
        )

    total_size = sum(
        os.path.getsize(os.path.join(chunks_dir, name))
        for _, name in chunk_files
    )

    if os.path.exists(model_path):
        if os.path.getsize(model_path) == total_size:
            print(f"Model already reconstructed: {filename}")
            return model_path

    temp_path = model_path + ".tmp"

    print(f"Reconstructing model: {filename}")

    try:
        with open(temp_path, "wb") as output:
            for _, name in chunk_files:
                chunk_path = os.path.join(chunks_dir, name)

                with open(chunk_path, "rb") as chunk:
                    while True:
                        data = chunk.read(1024 * 1024)

                        if not data:
                            break

                        output.write(data)

        if os.path.getsize(temp_path) != total_size:
            raise RuntimeError(
                f"Reconstructed file size mismatch: {filename}"
            )

        os.replace(temp_path, model_path)

    except Exception:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise

    print(f"Model reconstructed successfully: {filename}")

    return model_path


# Reconstruct large model files before loading
binary_model_path = reconstruct_model(
    "six_feature_binary_model.pkl"
)

attack_model_path = reconstruct_model(
    "six_feature_attack_model.pkl"
)

# Load model files
FEATURES = joblib.load(
    os.path.join(BASE_DIR, "six_feature_columns.pkl")
)

binary_model = joblib.load(binary_model_path)
attack_model = joblib.load(attack_model_path)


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
