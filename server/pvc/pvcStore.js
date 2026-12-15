import { EngineProcess } from "./bridge.js";

// gameId -> { userId, engine, playerColour, engineColour, difficulty, engineFirstMove?, status, moves[], busy }
const games = new Map();

export const pvcStore = {
  async createGame(gameId, userId, playerColour, difficulty = "hard") {
    const engineColour = playerColour === "white" ? "black" : "white";
    const engine = new EngineProcess(gameId, engineColour, difficulty);

    const game = {
      userId,
      engine,
      playerColour,
      engineColour,
      difficulty,
      engineFirstMove: null,
      status: "active",
      moves: [],
      busy: false,
      createdAt: Date.now(),
    };

    games.set(gameId, game);

    if (engineColour === "white") {
      await new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve();
        };

        const timer = setTimeout(finish, 5000);

        engine.once("message", (line) => {
          const parsed = engine._parseLine(line);
          if (parsed.type === "bestmove") {
            game.engineFirstMove = {
              from: parsed.from,
              to: parsed.to,
              promotion: parsed.promotion || null,
            };
            game.moves.push({ ...game.engineFirstMove, by: "engine" });
          }
          finish();
        });

        engine.start().catch(() => finish());
      });
    } else {
      await engine.start();
    }

    return game;
  },

  get(gameId) {
    return games.get(gameId) ?? null;
  },

  setStatus(gameId, status) {
    const g = games.get(gameId);
    if (g) g.status = status;
  },

  recordMove(gameId, move, by) {
    const g = games.get(gameId);
    if (g) g.moves.push({ ...move, by });
  },

  destroy(gameId) {
    const g = games.get(gameId);
    if (g) {
      g.engine.kill();
      games.delete(gameId);
      console.log(`[pvcStore] Destroyed game ${gameId}`);
    }
  },

  cleanup(maxAgeMs = 2 * 60 * 60 * 1000) {
    const now = Date.now();
    for (const [id, game] of games.entries()) {
      if (now - game.createdAt > maxAgeMs) {
        console.log(`[pvcStore] Cleaning up stale game ${id}`);
        this.destroy(id);
      }
    }
  },
};
