import { useState } from "react";
import axios from "axios";

export default function Login({ setToken }) {
  const [username, setUser] = useState("");
  const [password, setPass] = useState("");

  const login = async () => {
    const res = await axios.post("https://cyber-soc-1.onrender.com/login", {
      username,
      password,
    });

    setToken(res.data.token);
    localStorage.setItem("token", res.data.token);
  };

  return (
    <div className="card">
      <h2>🔐 SOC Login</h2>

      <input placeholder="username" onChange={(e) => setUser(e.target.value)} />
      <input type="password" onChange={(e) => setPass(e.target.value)} />

      <button onClick={login}>Login</button>
    </div>
  );
}