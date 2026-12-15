// Tracks active socketIds per userId so multi-tab/multi-device sessions
// remain online until the last live socket disconnects.

const userIdToSockets = new Map(); // number userId -> Set<socketId>

const toKey = (userId) => Number(userId);

const setOnline = (userId, socketId) => {
  const key = toKey(userId);
  if (!Number.isFinite(key)) return;
  if (!userIdToSockets.has(key)) {
    userIdToSockets.set(key, new Set());
  }
  const set = userIdToSockets.get(key);
  set.delete(socketId);
  set.add(socketId);
};

// Removes the disconnecting socketId. Returns true if the user now has 0 active sockets.
const setOffline = (userId, socketId) => {
  const key = toKey(userId);
  const set = userIdToSockets.get(key);
  if (!set) return true;
  if (socketId) {
    set.delete(socketId);
  } else {
    set.clear();
  }
  if (set.size === 0) {
    userIdToSockets.delete(key);
    return true;
  }
  return false;
};

const getLiveSocketIds = (userId, io = null) => {
  const key = toKey(userId);
  const set = userIdToSockets.get(key);
  if (!set || set.size === 0) return [];

  if (!io) return Array.from(set);

  const live = [];
  for (const sid of Array.from(set)) {
    if (io.sockets.sockets.get(sid)) {
      live.push(sid);
    } else {
      set.delete(sid);
    }
  }
  if (set.size === 0) {
    userIdToSockets.delete(key);
  }
  return live;
};

const getSocketId = (userId, io = null) => {
  const live = getLiveSocketIds(userId, io);
  return live.length > 0 ? live[live.length - 1] : null;
};

const isOnline = (userId, io = null) => {
  return getLiveSocketIds(userId, io).length > 0;
};

export default { setOnline, setOffline, getSocketId, getLiveSocketIds, isOnline };
