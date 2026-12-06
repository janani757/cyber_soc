import axios from "axios";

const API = axios.create({
  baseURL: "https://cyber-soc-2.onrender.com",
  headers: {
    "Content-Type": "application/json"
  },
  timeout: 120000
});

export default API;