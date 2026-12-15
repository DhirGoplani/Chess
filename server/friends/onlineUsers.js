// Tracks active socketIds per userId so multi-tab sessions remain online
// until the last tab disconnects.

const userIdToSockets = new Map(); // userId -> Set<socketId>

const setOnline = (userId, socketId) => {
  if (!userIdToSockets.has(userId)) {
    userIdToSockets.set(userId, new Set());
  }
  const set = userIdToSockets.get(userId);
  // Delete and re-add so iteration order keeps the newest socket last
  set.delete(socketId);
  set.add(socketId);
};

// Removes the disconnecting socketId. Returns true if the user now has 0 active sockets.
const setOffline = (userId, socketId) => {
  const set = userIdToSockets.get(userId);
  if (!set) return true;
  if (socketId) {
    set.delete(socketId);
  } else {
    set.clear();
  }
  if (set.size === 0) {
    userIdToSockets.delete(userId);
    return true;
  }
  return false;
};

const getSocketId = (userId) => {
  const set = userIdToSockets.get(userId);
  if (!set || set.size === 0) return null;
  let last = null;
  for (const sid of set) last = sid;
  return last;
};

const isOnline = (userId) => {
  const set = userIdToSockets.get(userId);
  return (set?.size ?? 0) > 0;
};

export default { setOnline, setOffline, getSocketId, isOnline };
