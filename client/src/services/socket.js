import { io } from "socket.io-client";

const socket = io("https://cyber-soc-2.onrender.com", {
  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 2000,
  timeout: 120000,
});

export default socket;