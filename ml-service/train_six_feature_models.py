import joblib
import pandas as pd

from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

FEATURES = ["dur", "spkts", "dpkts", "sbytes", "dbytes", "rate"]

df = pd.read_csv("dataset/UNSW_NB15.csv")
df = df.replace([float("inf"), -float("inf")], float("nan"))

X = df[FEATURES].apply(pd.to_numeric, errors="coerce")
y_binary = pd.to_numeric(df["label"], errors="coerce")

valid = y_binary.notna()
X = X.loc[valid]
y_binary = y_binary.loc[valid].astype(int)

def make_model():
    return Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("classifier", RandomForestClassifier(
            n_estimators=200,
            random_state=42,
            n_jobs=-1,
            class_weight="balanced"
        ))
    ])

# Binary SAFE / MALICIOUS model
X_train, X_test, y_train, y_test = train_test_split(
    X, y_binary, test_size=0.2, random_state=42, stratify=y_binary
)

binary_model = make_model()
binary_model.fit(X_train, y_train)

binary_predictions = binary_model.predict(X_test)
print("\nBINARY MODEL ACCURACY:",
      round(accuracy_score(y_test, binary_predictions) * 100, 2), "%")

joblib.dump(binary_model, "six_feature_binary_model.pkl")

# Attack classifier: malicious records only
attack_rows = df.loc[valid & (y_binary == 1)].copy()
X_attack = attack_rows[FEATURES].apply(pd.to_numeric, errors="coerce")
y_attack = attack_rows["attack_cat"].astype(str).str.strip()

attack_valid = y_attack.notna() & (y_attack != "") & (y_attack != "Normal")
X_attack = X_attack.loc[attack_valid]
y_attack = y_attack.loc[attack_valid]

X_train, X_test, y_train, y_test = train_test_split(
    X_attack, y_attack, test_size=0.2, random_state=42, stratify=y_attack
)

attack_model = make_model()
attack_model.fit(X_train, y_train)

attack_predictions = attack_model.predict(X_test)
print("\nATTACK TYPE MODEL ACCURACY:",
      round(accuracy_score(y_test, attack_predictions) * 100, 2), "%")
print("\nATTACK TYPE REPORT:")
print(classification_report(y_test, attack_predictions, zero_division=0))

joblib.dump(attack_model, "six_feature_attack_model.pkl")
joblib.dump(FEATURES, "six_feature_columns.pkl")

print("\nSUCCESS: Separate six-feature models saved.")
print("Existing model files were not modified.")
