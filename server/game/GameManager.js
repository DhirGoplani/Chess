import ChessGame from "./ChessGame.js";
import { pool, sql } from "../utils/connectDB.js";
import onlineUsers from "../friends/onlineUsers.js";

const FINISHED_GAME_TTL = 10 * 60 * 1000;

class GameManager {
  constructor() {
    this.games = new Map();
    this.playerGameMap = new Map(); // socketId -> gameId
    this.userGameMap = new Map();   // userId -> gameId
    this.finishedGames = new Map(); // gameId -> finished summary (for rematch / refresh)
  }

  async createGame(gameId, whitePlayer, blackPlayer, timeMs, format = null) {
    const resolvedFormat = format || whitePlayer.format || blackPlayer.format || "rapid";
    const game = new ChessGame(
      gameId,
      whitePlayer.socketId,
      blackPlayer.socketId,
      timeMs
    );

    game.whitePlayer = { ...whitePlayer, format: resolvedFormat };
    game.blackPlayer = { ...blackPlayer, format: resolvedFormat };
    game.format = resolvedFormat;
    game.moves = [];

    this.games.set(gameId, game);
    this.playerGameMap.set(whitePlayer.socketId, gameId);
    this.playerGameMap.set(blackPlayer.socketId, gameId);
    this.userGameMap.set(whitePlayer.userId, gameId);
    this.userGameMap.set(blackPlayer.userId, gameId);

    try {
      await sql`
        INSERT INTO games (id, white_player_id, black_player_id, status, game_type)
        VALUES (
          ${gameId},
          ${whitePlayer.userId},
          ${blackPlayer.userId},
          'playing',
          ${resolvedFormat}
        )
      `;
      console.log(`[GameManager] Game ${gameId} (${resolvedFormat}) saved to DB`);
    } catch (err) {
      console.error(`[GameManager] DB insert failed for ${gameId}:`, err.message);
    }

    return game;
  }

  recordMove(gameId, moveData) {
    const game = this.games.get(gameId);
    if (!game) return;
    if (!game.moves) game.moves = [];
    game.moves.push(moveData);
  }

  startTimer(gameId, io) {
    const game = this.games.get(gameId);
    if (!game) return;

    const onTick = (timers) => {
      io.to(gameId).emit("timerUpdate", {
        white: Math.max(0, timers.white),
        black: Math.max(0, timers.black),
      });
    };

    const onTimeout = (loserColour) => {
      if (game.ended) return;
      const winnerColour = loserColour === "white" ? "black" : "white";
      const winner = game[`${winnerColour}Player`];

      io.to(gameId).emit("gameOver", {
        status: "timeout",
        winner: winnerColour,
      });

      this.endGame(gameId, winner.userId, `${winnerColour}_wins`, io)
        .then(() => this.deleteGame(gameId))
        .catch((err) => console.error(`[GameManager] timeout endGame error:`, err.message));
    };

    game.startTimer(onTick, onTimeout);
    console.log(`[GameManager] Timer started for game ${gameId}`);
  }

  async endGame(gameId, winnerId, result, io) {
    const game = this.games.get(gameId);
    if (!game) {
      console.warn(`[GameManager] endGame called for unknown game ${gameId}`);
      return;
    }

    // Atomic synchronous idempotency guard — prevents double ELO updates or duplicate DB rows
    if (game.ended) {
      console.warn(`[GameManager] endGame already executed for ${gameId} — skipping`);
      return;
    }
    game.ended = true;
    game.stopTimer();
    game.clearAllDisconnectTimers();
    this.userGameMap.delete(game.whitePlayer.userId);
    this.userGameMap.delete(game.blackPlayer.userId);

    const whiteUserId = game.whitePlayer.userId;
    const blackUserId = game.blackPlayer.userId;
    const format = game.format || "rapid";
    const gId = game.gameId;
    const moves = [...(game.moves ?? [])];
    const pgnResult =
      winnerId === whiteUserId ? "1-0" : winnerId === blackUserId ? "0-1" : "1/2-1/2";
    const pgn = game.getPgn(pgnResult);

    let ratingInfo = null;
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");

        // Lock both user rows FIRST in deterministic ascending id order to prevent
        // ShareLock->ExclusiveLock deadlocks when two games finish concurrently.
        const [firstId, secondId] =
          whiteUserId < blackUserId ? [whiteUserId, blackUserId] : [blackUserId, whiteUserId];
        const userRowsRes = await client.query(
          `SELECT id, bullet_rating, blitz_rating, rapid_rating
           FROM users
           WHERE id = $1 OR id = $2
           ORDER BY id ASC
           FOR UPDATE`,
          [firstId, secondId]
        );

        // DB-level idempotency check: only transition from 'playing' -> 'finished' once
        const updateRes = await client.query(
          `UPDATE games
           SET status = 'finished',
               result = $1,
               winner_id = $2,
               ended_at = now(),
               pgn = $3
           WHERE id = $4 AND status = 'playing'
           RETURNING id`,
          [result, winnerId, pgn, gameId]
        );

        if (updateRes.rowCount === 0) {
          await client.query("ROLLBACK");
          console.warn(`[GameManager] Game ${gameId} was already finished in DB — skipping`);
          return;
        }

        // Batch insert all moves in a single query
        if (moves.length > 0) {
          const gameIds = [];
          const moveNums = [];
          const colours = [];
          const fromSqs = [];
          const toSqs = [];
          const sans = [];
          const fens = [];
          const timesLeft = [];

          for (const m of moves) {
            gameIds.push(gId);
            moveNums.push(m.moveNumber);
            colours.push(m.colour);
            fromSqs.push(m.from);
            toSqs.push(m.to);
            sans.push(m.san);
            fens.push(m.fen);
            timesLeft.push(m.timeLeft != null ? Math.round(m.timeLeft) : null);
          }

          await client.query(
            `INSERT INTO game_moves
               (game_id, move_number, colour, from_square, to_square, san, fen, time_left)
             SELECT * FROM unnest(
               $1::uuid[], $2::int[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::int[]
             )`,
            [gameIds, moveNums, colours, fromSqs, toSqs, sans, fens, timesLeft]
          );
        }

        const whiteRow = userRowsRes.rows.find((r) => r.id === whiteUserId);
        const blackRow = userRowsRes.rows.find((r) => r.id === blackUserId);
        const col = ["bullet", "blitz", "rapid"].includes(format)
          ? `${format}_rating`
          : "rapid_rating";

        const whiteRating = whiteRow?.[col] ?? 800;
        const blackRating = blackRow?.[col] ?? 800;

        const expectedWhite = 1 / (1 + Math.pow(10, (blackRating - whiteRating) / 400));
        const expectedBlack = 1 - expectedWhite;

        let actualWhite, actualBlack;
        if (winnerId === null) {
          actualWhite = 0.5;
          actualBlack = 0.5;
        } else if (winnerId === whiteUserId) {
          actualWhite = 1;
          actualBlack = 0;
        } else {
          actualWhite = 0;
          actualBlack = 1;
        }

        const K = 16;
        const whiteChange = Math.round(K * (actualWhite - expectedWhite));
        const blackChange = Math.round(K * (actualBlack - expectedBlack));
        const newWhiteRating = Math.max(100, whiteRating + whiteChange);
        const newBlackRating = Math.max(100, blackRating + blackChange);

        await client.query(`UPDATE users SET ${col} = $1 WHERE id = $2`, [newWhiteRating, whiteUserId]);
        await client.query(`UPDATE users SET ${col} = $1 WHERE id = $2`, [newBlackRating, blackUserId]);

        await client.query(
          `INSERT INTO rating_history (user_id, game_id, game_type, rating_before, rating_after, change)
           VALUES ($1, $2, $3, $4, $5, $6), ($7, $2, $3, $8, $9, $10)`,
          [
            whiteUserId, gId, format, whiteRating, newWhiteRating, whiteChange,
            blackUserId, blackRating, newBlackRating, blackChange,
          ]
        );

        const whiteResult = winnerId === whiteUserId ? "win" : winnerId === null ? "draw" : "loss";
        const blackResult = winnerId === blackUserId ? "win" : winnerId === null ? "draw" : "loss";

        await client.query(
          `INSERT INTO game_history
             (game_id, user_id, opponent_id, user_colour, result, game_type, rating_before, rating_after, rating_change)
           VALUES
             ($1, $2, $3, 'white', $4, $5, $6, $7, $8),
             ($1, $3, $2, 'black', $9, $5, $10, $11, $12)`,
          [
            gId,
            whiteUserId,
            blackUserId,
            whiteResult,
            format,
            whiteRating,
            newWhiteRating,
            whiteChange,
            blackResult,
            blackRating,
            newBlackRating,
            blackChange,
          ]
        );

        await client.query("COMMIT");

        ratingInfo = {
          newWhiteRating,
          newBlackRating,
          whiteChange,
          blackChange,
        };

        console.log(
          `[ELO] White ${whiteUserId}: ${whiteRating} -> ${newWhiteRating} (${whiteChange >= 0 ? "+" : ""}${whiteChange}) | Black ${blackUserId}: ${blackRating} -> ${newBlackRating} (${blackChange >= 0 ? "+" : ""}${blackChange})`
        );
        break;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        if (err.code === "40P01" && attempt < MAX_ATTEMPTS) {
          console.warn(`[GameManager] Deadlock on attempt ${attempt} for ${gameId}, retrying...`);
          await new Promise((r) => setTimeout(r, 50 * attempt));
          continue;
        }
        console.error(`[GameManager] endGame transaction error for ${gameId}:`, err.message);
        break;
      } finally {
        client.release();
      }
    }

    // Cache finished game summary for rematch / page refresh
    const winnerColour =
      winnerId === whiteUserId ? "white" : winnerId === blackUserId ? "black" : "draw";
    this.finishedGames.set(gameId, {
      gameId,
      whitePlayer: { ...game.whitePlayer, rating: ratingInfo?.newWhiteRating ?? game.whitePlayer.rating },
      blackPlayer: { ...game.blackPlayer, rating: ratingInfo?.newBlackRating ?? game.blackPlayer.rating },
      format,
      timeControl: game.timeControl,
      result,
      winner: winnerColour,
      board: game.chess.fen(),
      moveHistory: [...(game.moveHistory ?? [])],
      lastMove: game.lastMove,
      timers: { ...game.timers },
      rematchOffer: null,
      finishedAt: Date.now(),
    });
    setTimeout(() => this.finishedGames.delete(gameId), FINISHED_GAME_TTL);

    // Emit rating updates to current live sockets
    if (io && ratingInfo) {
      const liveWhiteSocket = onlineUsers.getSocketId(whiteUserId) || game.whitePlayer.socketId;
      const liveBlackSocket = onlineUsers.getSocketId(blackUserId) || game.blackPlayer.socketId;

      if (liveWhiteSocket) {
        io.to(liveWhiteSocket).emit("ratingUpdate", {
          newRating: ratingInfo.newWhiteRating,
          change: ratingInfo.whiteChange,
          format,
        });
      }
      if (liveBlackSocket) {
        io.to(liveBlackSocket).emit("ratingUpdate", {
          newRating: ratingInfo.newBlackRating,
          change: ratingInfo.blackChange,
          format,
        });
      }
    }
  }

  rebindSocket(gameId, userId, newSocketId) {
    const game = this.games.get(gameId);
    if (!game) return null;
    const colour = game.getColorByUserId(userId);
    if (!colour) return null;

    const oldSocketId = game.players[colour];
    if (oldSocketId && oldSocketId !== newSocketId) {
      this.playerGameMap.delete(oldSocketId);
    }
    this.playerGameMap.set(newSocketId, gameId);
    game.rebindPlayerSocket(colour, newSocketId);
    game.clearDisconnectTimer(colour);
    return { game, colour };
  }

  getGame(gameId) {
    return this.games.get(gameId) ?? null;
  }

  getFinishedGame(gameId) {
    return this.finishedGames.get(gameId) ?? null;
  }

  getGameByPlayer(socketId) {
    const gameId = this.playerGameMap.get(socketId);
    return gameId ? (this.games.get(gameId) ?? null) : null;
  }

  getGameByUser(userId) {
    const gameId = this.userGameMap.get(userId);
    return gameId ? (this.games.get(gameId) ?? null) : null;
  }

  deleteGame(gameId) {
    const game = this.games.get(gameId);
    if (!game) return;
    game.stopTimer();
    game.clearAllDisconnectTimers();
    this.playerGameMap.delete(game.whitePlayer.socketId);
    this.playerGameMap.delete(game.blackPlayer.socketId);
    this.userGameMap.delete(game.whitePlayer.userId);
    this.userGameMap.delete(game.blackPlayer.userId);
    this.games.delete(gameId);
    console.log(`[GameManager] Game ${gameId} removed from memory`);
  }

  removePlayer(socketId) {
    const game = this.getGameByPlayer(socketId);
    if (game) {
      this.deleteGame(game.gameId);
      return game;
    }
    return null;
  }
}

export default new GameManager();
