import { v4 as uuidv4 } from "uuid";
import GameManager from "../game/GameManager.js";

class MatchmakingQueue {
  constructor() {
    this.queues = {
      bullet: [],
      blitz: [],
      rapid: [],
    };

    this.EXPAND_INTERVAL = 5000;  // expand range every 5 s
    this.EXPAND_AMOUNT = 50;      // rating points per expansion
    this.INITIAL_RANGE = 200;     // starting rating range
    this.MAX_WAIT = 30000;        // after 30 s, match any rating in same timeControl
    this._tickLock = false;
  }

  async addPlayer(playerInfo) {
    const { socketId, userId, format } = playerInfo;
    const queue = this.queues[format];
    if (!queue) return null;

    // Remove any stale queue entries for this user or socket across all formats
    this.removeByUser(userId);
    this.removePlayer(socketId);

    playerInfo.joinedAt = Date.now();
    this.queues[format].push(playerInfo);

    return this.findMatch(socketId, format);
  }

  async findMatch(socketId, format) {
    const queue = this.queues[format];
    const player = queue.find((p) => p.socketId === socketId);
    if (!player) return null;

    const waitTime = Date.now() - player.joinedAt;
    const extraRange = Math.floor(waitTime / this.EXPAND_INTERVAL) * this.EXPAND_AMOUNT;
    const range = waitTime >= this.MAX_WAIT ? Infinity : this.INITIAL_RANGE + extraRange;

    const opponent = queue.find((p) => {
      if (p.socketId === socketId) return false;
      if (p.userId === player.userId) return false; // Never match a user against themselves
      if (p.timeControl !== player.timeControl) return false;
      const oppWait = Date.now() - p.joinedAt;
      const oppRange =
        oppWait >= this.MAX_WAIT
          ? Infinity
          : this.INITIAL_RANGE + Math.floor(oppWait / this.EXPAND_INTERVAL) * this.EXPAND_AMOUNT;
      const effectiveRange = Math.max(range, oppRange);
      return Math.abs(p.rating - player.rating) <= effectiveRange;
    });

    if (!opponent) return null;

    this.queues[format] = this.queues[format].filter(
      (p) => p.socketId !== socketId && p.socketId !== opponent.socketId
    );

    const [white, black] = Math.random() > 0.5 ? [player, opponent] : [opponent, player];
    const timeControl = player.timeControl;
    const gameId = uuidv4();

    await GameManager.createGame(gameId, white, black, timeControl, format);

    return { gameId, format, timeControl, players: { white, black } };
  }

  async tick(io) {
    if (this._tickLock) return;
    this._tickLock = true;
    try {
      for (const format of ["bullet", "blitz", "rapid"]) {
        const snapshot = [...this.queues[format]];
        for (const player of snapshot) {
          // Ensure player is still in queue before trying to match
          if (!this.queues[format].some((p) => p.socketId === player.socketId)) continue;
          const match = await this.findMatch(player.socketId, format);
          if (match) this._emitMatchFound(io, match);
        }
      }
    } finally {
      this._tickLock = false;
    }
  }

  _emitMatchFound(io, match) {
    const { gameId, format, timeControl, players } = match;

    io.sockets.sockets.get(players.white.socketId)?.join(gameId);
    io.sockets.sockets.get(players.black.socketId)?.join(gameId);

    io.to(players.white.socketId).emit("gameStart", {
      gameId,
      color: "white",
      format,
      timeControl,
      opponent: { username: players.black.username, rating: players.black.rating },
    });

    io.to(players.black.socketId).emit("gameStart", {
      gameId,
      color: "black",
      format,
      timeControl,
      opponent: { username: players.white.username, rating: players.white.rating },
    });

    GameManager.startTimer(gameId, io);
    console.log(`[Matchmaking] Game started: ${gameId} | Format: ${format} | Time: ${timeControl}ms`);
  }

  removePlayer(socketId) {
    for (const format of ["bullet", "blitz", "rapid"]) {
      this.queues[format] = this.queues[format].filter((p) => p.socketId !== socketId);
    }
  }

  removeByUser(userId) {
    for (const format of ["bullet", "blitz", "rapid"]) {
      this.queues[format] = this.queues[format].filter((p) => p.userId !== userId);
    }
  }

  getQueueLength(format) {
    return format
      ? this.queues[format]?.length ?? 0
      : Object.values(this.queues).reduce((a, q) => a + q.length, 0);
  }
}

export default new MatchmakingQueue();
