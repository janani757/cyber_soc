import pandas as pd
import joblib

from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score

# =====================================
# LOAD DATASET
# =====================================

df = pd.read_csv("dataset/UNSW_NB15.csv")

print("Dataset Shape:", df.shape)

# =====================================
# CLEAN DATA
# =====================================

df = df.replace([float("inf"), -float("inf")], 0)
df = df.fillna(0)

# =====================================
# ENCODE CATEGORICAL COLUMNS
# =====================================

label_encoders = {}

for col in df.select_dtypes(include=["object"]).columns:

    le = LabelEncoder()

    df[col] = le.fit_transform(df[col].astype(str))

    label_encoders[col] = le

# =====================================
# TARGET
# =====================================

y = df["label"]

# =====================================
# REMOVE OUTPUT COLUMNS
# =====================================

drop_columns = ["label"]

if "attack_cat" in df.columns:
    drop_columns.append("attack_cat")

X = df.drop(columns=drop_columns)

# =====================================
# SAVE FEATURE NAMES
# =====================================

joblib.dump(X.columns.tolist(), "feature_columns.pkl")

# =====================================
# SAVE LABEL ENCODERS
# =====================================

joblib.dump(label_encoders, "label_encoders.pkl")

# =====================================
# TRAIN / TEST SPLIT
# =====================================

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42,
    stratify=y
)

# =====================================
# TRAIN MODEL
# =====================================

model = RandomForestClassifier(
    n_estimators=200,
    random_state=42,
    n_jobs=-1
)

model.fit(X_train, y_train)

# =====================================
# EVALUATE
# =====================================

pred = model.predict(X_test)

accuracy = accuracy_score(y_test, pred)

print(f"\nModel Accuracy : {accuracy*100:.2f}%")

# =====================================
# SAVE MODEL
# =====================================

joblib.dump(model, "model.pkl")

print("\nModel saved successfully.")
print("feature_columns.pkl saved.")
print("label_encoders.pkl saved.")
print("Training completed successfully.")