
import axios from "axios";

const API = axios.create({
  baseURL: "https://cyber-soc-1-ixgr.onrender.com",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 120000,
});

export default API;
