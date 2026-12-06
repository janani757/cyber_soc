from memory_engine import remember, retrieve_memory


def analyze_incident(data, question=None):

    if question:

        past = retrieve_memory(question)

        if past:
            return past

    prediction = data.get("prediction", "SAFE")
    risk = int(data.get("riskScore", 0))
    level = data.get("riskLevel", "SAFE")

    if prediction == "MALICIOUS":

        answer = {

            "prediction": prediction,

            "riskScore": risk,

            "riskLevel": level,

            "summary": "High confidence malicious network activity detected.",

            "reason": (
                "The Random Forest model identified traffic patterns "
                "that closely resemble known cyber attacks."
            ),

            "recommendation": [
                "Block the source IP",
                "Isolate the affected host",
                "Enable deep packet inspection",
                "Generate an incident report",
                "Notify the SOC analyst immediately"
            ]
        }

    else:

        answer = {

            "prediction": prediction,

            "riskScore": risk,

            "riskLevel": level,

            "summary": "Network traffic appears normal.",

            "reason": (
                "The AI model did not detect characteristics that "
                "match known malicious traffic."
            ),

            "recommendation": [
                "Continue monitoring traffic",
                "No immediate action required",
                "Keep IDS/IPS enabled"
            ]
        }

    remember(str(data), answer)

    return answer