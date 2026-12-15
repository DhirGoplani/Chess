import { io } from "socket.io-client";
import { getApiUrl } from "../utils/apiUrl";

let socket = null;
let currentToken = null;

export const getSocket = () => {
  const token = localStorage.getItem("token");

  if (socket && currentToken === token) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  currentToken = token;
  socket = io(getApiUrl(), {
    auth: { token },
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 800,
  });

  return socket;
};

export const connectSocket = () => {
  const token = localStorage.getItem("token");
  if (!token) return null;

  const s = getSocket();
  s.auth = { token };
  if (!s.connected) s.connect();
  return s;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    currentToken = null;
  }
};
