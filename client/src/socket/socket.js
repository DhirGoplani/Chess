import { io } from "socket.io-client";
import { getApiUrl } from "../utils/apiUrl";

let socket = null;
let currentToken = null;
let lifecycleBound = false;

function bindLifecycleReconnect() {
  if (lifecycleBound || typeof window === "undefined") return;
  lifecycleBound = true;

  const tryReconnect = () => {
    const token = localStorage.getItem("token");
    if (!token || !socket) return;
    socket.auth = { token };
    if (!socket.connected) {
      socket.connect();
    }
  };

  window.addEventListener("online", tryReconnect);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tryReconnect();
  });
}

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
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
    reconnectionDelayMax: 5000,
  });

  bindLifecycleReconnect();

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
