import axios from "axios";

const baseURL = (
  process.env.REACT_APP_API_URL ||
  "https://cyber-soc-1.onrender.com"
).replace(/\/+$/, "");

const API = axios.create({
  baseURL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json"
  }
});

export default API;
