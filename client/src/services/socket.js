
import { io } from "socket.io-client";

const socket = io("https://cyber-soc-1-ixgr.onrender.com", {
  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 2000,
});

export default socket;
