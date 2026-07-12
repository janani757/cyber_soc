import { useState } from "react";
import axios from "axios";

export default function ChatCopilot() {
  const [msg, setMsg] = useState("");
  const [chat, setChat] = useState([]);

  const ask = async () => {
    const res = await axios.post("https://cyber-soc-1.onrender.com/copilot", {
      threat_score: Math.floor(Math.random() * 100),
    });

    setChat([
      ...chat,
      {
        q: msg,
        a: `${res.data.summary} | ${res.data.recommendation}`,
      },
    ]);

    setMsg("");
  };

  return (
    <div className="card chat">
      <h2>🧠 SOC GPT Copilot</h2>

      <div className="chat-box">
        {chat.map((c, i) => (
          <div key={i} className="msg">
            <p><b>You:</b> {c.q}</p>
            <p><b>AI:</b> {c.a}</p>
          </div>
        ))}
      </div>

      <input
        value={msg}
        onChange={(e) => setMsg(e.target.value)}
        placeholder="Ask: Why was this IP flagged?"
      />
      <button onClick={ask}>Ask</button>
    </div>
  );
}