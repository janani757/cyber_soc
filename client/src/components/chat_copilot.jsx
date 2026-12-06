import { useState } from "react";
import API from "../services/api";

export default function ChatCopilot() {
  const [msg, setMsg] = useState("");
  const [chat, setChat] = useState([]);
  const [loading, setLoading] = useState(false);

  const ask = async () => {
    const question = msg.trim();
    if (!question || loading) return;

    setLoading(true);
    setChat((previous) => [
      ...previous,
      { q: question, a: "Analysing the latest stored ML prediction..." }
    ]);
    setMsg("");

    try {
      const response = await API.post("/api/copilot", {
        question
      });

      const data = response.data;
      const recommendations = Array.isArray(data.recommendation)
        ? data.recommendation.join(" ")
        : data.recommendation || "";

      const answer = [
        data.summary || "",
        data.reason || "",
        recommendations,
        data.note || ""
      ].filter(Boolean).join("\n\n");

      setChat((previous) => {
        const updated = [...previous];
        updated[updated.length - 1] = {
          q: question,
          a: answer || "No explanation was returned."
        };
        return updated;
      });
    } catch (error) {
      const message =
        error.response?.data?.error ||
        error.message ||
        "Copilot request failed.";

      setChat((previous) => {
        const updated = [...previous];
        updated[updated.length - 1] = {
          q: question,
          a: message
        };
        return updated;
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card chat">
      <h2>SOC Copilot</h2>
      <p>Ask about the latest stored ML prediction.</p>

      <div className="chat-box">
        {chat.map((item, index) => (
          <div key={index} className="msg">
            <p><b>You:</b> {item.q}</p>
            <p style={{ whiteSpace: "pre-wrap" }}><b>Copilot:</b> {item.a}</p>
          </div>
        ))}
      </div>

      <input
        value={msg}
        onChange={(event) => setMsg(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") ask();
        }}
        placeholder="Ask: Explain the latest threat prediction"
      />

      <button onClick={ask} disabled={loading || !msg.trim()}>
        {loading ? "Thinking..." : "Ask"}
      </button>
    </div>
  );
}
