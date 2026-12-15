import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import GameManager from "../game/GameManager.js";
import MatchmakingQueue from "../matchmaking/MatchmakingQueue.js";
import { TIME_CONTROLS } from "../game/ChessGame.js";
import { sql } from "../utils/connectDB.js";
import onlineUsers from "../friends/onlineUsers.js";

const pendingChallenges = new Map();
const CHALLENGE_TTL = 30000;
const DISCONNECT_GRACE_MS = 15000;

const VALID_TIME_CONTROLS = new Set(
  Object.values(TIME_CONTROLS).flat().map((t) => t.ms)
);

const socketHandler = (io) => {
  // Auth middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("No token provided"));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        id: decoded.id,
        username: decoded.username,
        bullet_rating: decoded.bullet_rating ?? 800,
        blitz_rating: decoded.blitz_rating ?? 800,
        rapid_rating: decoded.rapid_rating ?? 800,
      };
      next();
    } catch {
      return next(new Error("Invalid token"));
    }
  });

  // Matchmaking tick
  setInterval(() => {
    MatchmakingQueue.tick(io).catch((err) =>
      console.error("[Matchmaking] tick error:", err.message)
    );
  }, 5000);

  // Sweep expired challenges
  setInterval(() => {
    const now = Date.now();
    for (const [challengeId, ch] of pendingChallenges.entries()) {
      if (now - ch.createdAt > CHALLENGE_TTL) {
        const challengerSocket = onlineUsers.getSocketId(ch.challengerId) || ch.challengerSocketId;
        if (challengerSocket) io.to(challengerSocket).emit("challengeExpired", { challengeId });
        const targetSocketId = onlineUsers.getSocketId(ch.targetId);
        if (targetSocketId) io.to(targetSocketId).emit("challengeExpired", { challengeId });
        pendingChallenges.delete(challengeId);
      }
    }
  }, 5000);

  io.on("connection", (socket) => {
    console.log(`Player connected: ${socket.id} | User: ${socket.user.username}`);
    onlineUsers.setOnline(socket.user.id, socket.id);
    io.emit("friendStatusChanged", { userId: socket.user.id, isOnline: true });

    // Auto-rejoin active game on reconnect / page refresh
    const activeGame = GameManager.getGameByUser(socket.user.id);
    if (activeGame && !activeGame.ended) {
      const rebound = GameManager.rebindSocket(activeGame.gameId, socket.user.id, socket.id);
      if (rebound) {
        socket.join(activeGame.gameId);
        io.to(activeGame.gameId).emit("opponentReconnected", { colour: rebound.colour });
        console.log(`[Game] ${socket.user.username} reconnected to game ${activeGame.gameId}`);
      }
    }

    // ── Join / Sync Game State (supports refresh & reconnection)
    socket.on("joinGame", ({ gameId }) => {
      if (!gameId) return;

      const game = GameManager.getGame(gameId);
      if (game && !game.ended) {
        const colour = game.getColorByUserId(socket.user.id);
        if (!colour) {
          socket.emit("gameError", { message: "You are not a participant in this game" });
          return;
        }

        GameManager.rebindSocket(gameId, socket.user.id, socket.id);
        socket.join(gameId);
        io.to(gameId).emit("opponentReconnected", { colour });

        const oppColour = colour === "white" ? "black" : "white";
        const mePlayer = colour === "white" ? game.whitePlayer : game.blackPlayer;
        const oppPlayer = oppColour === "white" ? game.whitePlayer : game.blackPlayer;

        socket.emit("gameState", {
          gameId,
          color: colour,
          format: game.format,
          timeControl: game.timeControl,
          opponent: { username: oppPlayer.username, rating: oppPlayer.rating },
          me: { username: mePlayer.username, rating: mePlayer.rating },
          ...game.getBoardState(),
          opponentDisconnected: game.disconnected[oppColour],
        });
        return;
      }

      // Check recently finished game cache (so refresh after gameOver still shows result & rematch)
      const finished = GameManager.getFinishedGame(gameId);
      if (finished) {
        const isWhite = finished.whitePlayer.userId === socket.user.id;
        const isBlack = finished.blackPlayer.userId === socket.user.id;
        if (!isWhite && !isBlack) {
          socket.emit("gameError", { message: "Game not found" });
          return;
        }
        socket.join(gameId);
        const colour = isWhite ? "white" : "black";
        const mePlayer = isWhite ? finished.whitePlayer : finished.blackPlayer;
        const oppPlayer = isWhite ? finished.blackPlayer : finished.whitePlayer;

        socket.emit("gameState", {
          gameId,
          color: colour,
          format: finished.format,
          timeControl: finished.timeControl,
          opponent: { username: oppPlayer.username, rating: oppPlayer.rating },
          me: { username: mePlayer.username, rating: mePlayer.rating },
          board: finished.board,
          turn: "white",
          status: "over",
          result: finished.result,
          winner: finished.winner,
          moveHistory: finished.moveHistory,
          lastMove: finished.lastMove,
          timers: finished.timers,
          drawOffer: null,
          rematchOffer: finished.rematchOffer,
        });
        return;
      }

      socket.emit("gameNotFound", { gameId });
    });

    // ── Find match
    socket.on("findMatch", async ({ format, timeControl }) => {
      if (!["bullet", "blitz", "rapid"].includes(format)) {
        socket.emit("error", { message: "Invalid format" });
        return;
      }
      if (!VALID_TIME_CONTROLS.has(timeControl)) {
        socket.emit("error", { message: "Invalid time control" });
        return;
      }
      if (GameManager.getGameByUser(socket.user.id)) {
        socket.emit("error", { message: "You already have an active game in progress" });
        return;
      }

      socket.searchCancelled = false;

      let rating = socket.user[`${format}_rating`] ?? 800;
      try {
        const [row] = await sql`
          SELECT bullet_rating, blitz_rating, rapid_rating
          FROM users
          WHERE id = ${socket.user.id}
        `;
        if (row) {
          const col = `${format}_rating`;
          if (row[col] != null) rating = row[col];
        }
      } catch (err) {
        console.error(`[Matchmaking] rating lookup failed for ${socket.user.username}:`, err.message);
      }

      // Guard against cancelSearch or disconnect arriving during the async DB lookup
      if (!socket.connected || socket.searchCancelled) {
        return;
      }

      const playerInfo = {
        socketId: socket.id,
        userId: socket.user.id,
        username: socket.user.username,
        rating,
        format,
        timeControl,
      };

      console.log(`[Matchmaking] ${socket.user.username} looking for ${format} ${timeControl}ms | Rating: ${rating}`);

      try {
        const match = await MatchmakingQueue.addPlayer(playerInfo);
        if (match) {
          MatchmakingQueue._emitMatchFound(io, match);
        } else {
          socket.emit("waiting", { message: "Searching for an opponent..." });
        }
      } catch (err) {
        console.error(`[Matchmaking] addPlayer error:`, err.message);
        socket.emit("error", { message: "Failed to enter matchmaking queue" });
      }
    });

    // ── Cancel search
    socket.on("cancelSearch", () => {
      socket.searchCancelled = true;
      MatchmakingQueue.removePlayer(socket.id);
      MatchmakingQueue.removeByUser(socket.user.id);
      console.log(`[Matchmaking] ${socket.user.username} cancelled search`);
    });

    // ── Challenge a friend
    socket.on("challengeFriend", ({ friendId, format, timeControl }) => {
      const targetId = Number(friendId);
      if (!["bullet", "blitz", "rapid"].includes(format) || !VALID_TIME_CONTROLS.has(timeControl)) {
        socket.emit("challengeFailed", { message: "Invalid format or time control" });
        return;
      }
      if (!Number.isFinite(targetId) || targetId === Number(socket.user.id)) {
        socket.emit("challengeFailed", { message: "Invalid friend target" });
        return;
      }
      if (GameManager.getGameByUser(socket.user.id)) {
        socket.emit("challengeFailed", { message: "Finish your current game before challenging" });
        return;
      }
      if (GameManager.getGameByUser(targetId)) {
        socket.emit("challengeFailed", { message: "Friend is currently in another game" });
        return;
      }

      const friendSocketIds = onlineUsers.getLiveSocketIds(targetId, io);
      if (friendSocketIds.length === 0) {
        io.emit("friendStatusChanged", { userId: targetId, isOnline: false });
        socket.emit("challengeFailed", { message: "Friend is not online" });
        return;
      }

      const challengeId = uuidv4();
      pendingChallenges.set(challengeId, {
        challengerSocketId: socket.id,
        challengerId: Number(socket.user.id),
        challengerUsername: socket.user.username,
        targetId,
        format,
        timeControl,
        createdAt: Date.now(),
      });

      for (const sid of friendSocketIds) {
        io.to(sid).emit("challengeReceived", {
          challengeId,
          from: { id: Number(socket.user.id), username: socket.user.username },
          format,
          timeControl,
        });
      }

      socket.emit("challengeSent", { challengeId, targetId });
    });

    // ── Cancel outgoing challenge
    socket.on("cancelChallenge", ({ challengeId }) => {
      const ch = pendingChallenges.get(challengeId);
      if (ch && ch.challengerId === Number(socket.user.id)) {
        for (const sid of onlineUsers.getLiveSocketIds(ch.targetId, io)) {
          io.to(sid).emit("challengeCancelled", { challengeId });
        }
        pendingChallenges.delete(challengeId);
      }
    });

    // ── Respond to challenge
    socket.on("respondChallenge", async ({ challengeId, accept }) => {
      const challenge = pendingChallenges.get(challengeId);
      if (!challenge) {
        socket.emit("challengeFailed", { message: "Challenge no longer valid" });
        return;
      }
      if (challenge.targetId !== socket.user.id) return;

      pendingChallenges.delete(challengeId);

      const challengerSocketId =
        onlineUsers.getSocketId(challenge.challengerId) || challenge.challengerSocketId;

      if (!accept) {
        if (challengerSocketId) {
          io.to(challengerSocketId).emit("challengeDeclined", { by: socket.user.username });
        }
        return;
      }

      if (!challengerSocketId || !io.sockets.sockets.get(challengerSocketId)) {
        socket.emit("challengeFailed", { message: "Challenger went offline" });
        return;
      }
      if (GameManager.getGameByUser(challenge.challengerId) || GameManager.getGameByUser(socket.user.id)) {
        socket.emit("challengeFailed", { message: "One of the players is already in a game" });
        return;
      }

      const ratingCol = `${challenge.format}_rating`;
      let challengerRating = 800;
      let responderRating = 800;
      try {
        const rows = await sql`
          SELECT id, bullet_rating, blitz_rating, rapid_rating
          FROM users
          WHERE id = ${challenge.challengerId} OR id = ${socket.user.id}
        `;
        const challengerRow = rows.find((r) => r.id === challenge.challengerId);
        const responderRow = rows.find((r) => r.id === socket.user.id);
        if (challengerRow?.[ratingCol] != null) challengerRating = challengerRow[ratingCol];
        if (responderRow?.[ratingCol] != null) responderRating = responderRow[ratingCol];
      } catch (err) {
        console.error(`[Challenge] rating lookup failed for ${challengeId}:`, err.message);
      }

      const challengerPlayer = {
        socketId: challengerSocketId,
        userId: challenge.challengerId,
        username: challenge.challengerUsername,
        rating: challengerRating,
        format: challenge.format,
      };
      const responderPlayer = {
        socketId: socket.id,
        userId: socket.user.id,
        username: socket.user.username,
        rating: responderRating,
        format: challenge.format,
      };

      const [white, black] =
        Math.random() > 0.5
          ? [challengerPlayer, responderPlayer]
          : [responderPlayer, challengerPlayer];

      const gameId = uuidv4();

      try {
        await GameManager.createGame(gameId, white, black, challenge.timeControl, challenge.format);
        MatchmakingQueue._emitMatchFound(io, {
          gameId,
          format: challenge.format,
          timeControl: challenge.timeControl,
          players: { white, black },
        });
      } catch (err) {
        console.error(`[Challenge] createGame failed for ${gameId}:`, err.message);
      }
    });

    // ── Make move
    socket.on("makeMove", ({ gameId, from, to, promotion }) => {
      const game = GameManager.getGame(gameId);
      if (!game || game.ended) {
        socket.emit("error", { message: "Game not found or already over" });
        return;
      }

      const playerColor = game.getPlayerColor(socket.id) || game.getColorByUserId(socket.user.id);
      if (!playerColor) {
        socket.emit("error", { message: "You are not in this game" });
        return;
      }
      if (playerColor !== game.getCurrentTurn()) {
        socket.emit("error", { message: "Not your turn" });
        return;
      }

      const result = game.makeMove(from, to, promotion);
      if (!result.success) {
        socket.emit("error", { message: result.message ?? "Invalid move" });
        return;
      }

      const moveNumber = game.moveHistory.length;
      GameManager.recordMove(gameId, {
        moveNumber,
        colour: playerColor,
        from,
        to,
        fen: result.board,
        san: result.move.san,
        timeLeft: result.timers?.[playerColor] ?? null,
      });

      io.to(gameId).emit("moveMade", {
        from,
        to,
        board: result.board,
        status: result.status,
        turn: result.turn,
        moveHistory: result.moveHistory,
      });

      io.to(gameId).emit("timerUpdate", {
        white: Math.max(0, result.timers.white),
        black: Math.max(0, result.timers.black),
      });

      if (result.status === "checkmate") {
        const winnerId =
          playerColor === "white" ? game.whitePlayer.userId : game.blackPlayer.userId;

        io.to(gameId).emit("gameOver", {
          status: "checkmate",
          winner: playerColor,
        });

        GameManager.endGame(gameId, winnerId, "checkmate", io)
          .then(() => GameManager.deleteGame(gameId))
          .catch((err) => console.error("[socketHandler] endGame error:", err.message));
      } else if (result.status === "draw") {
        const drawReason = result.reason || "draw";
        io.to(gameId).emit("gameOver", {
          status: drawReason,
          winner: "draw",
        });

        GameManager.endGame(gameId, null, drawReason, io)
          .then(() => GameManager.deleteGame(gameId))
          .catch((err) => console.error("[socketHandler] draw endGame error:", err.message));
      }
    });

    // ── Offer draw
    socket.on("offerDraw", ({ gameId }) => {
      const game = GameManager.getGame(gameId);
      if (!game || game.ended) {
        socket.emit("error", { message: "Game not found" });
        return;
      }

      const playerColor = game.getPlayerColor(socket.id) || game.getColorByUserId(socket.user.id);
      if (!playerColor) {
        socket.emit("error", { message: "You are not in this game" });
        return;
      }

      if (!game.offerDraw(playerColor)) {
        socket.emit("drawOfferRejected", {
          message: game.drawOffer
            ? "A draw offer is already pending"
            : "You must make a move before offering another draw",
        });
        return;
      }

      const opponentColor = playerColor === "white" ? "black" : "white";
      const opponentSocket = game.players[opponentColor];

      io.to(opponentSocket).emit("drawOffered", { by: playerColor });
      socket.emit("drawOfferSent", { by: playerColor });
    });

    // ── Respond to draw offer
    socket.on("respondDraw", ({ gameId, accept }) => {
      const game = GameManager.getGame(gameId);
      if (!game || game.ended) return;

      const playerColor = game.getPlayerColor(socket.id) || game.getColorByUserId(socket.user.id);
      if (!playerColor) return;
      if (!game.drawOffer || game.drawOffer === playerColor) return;

      const offerColor = game.respondDraw(accept);
      if (!offerColor) return;

      if (accept) {
        io.to(gameId).emit("gameOver", {
          status: "draw",
          winner: "draw",
        });

        GameManager.endGame(gameId, null, "draw_agreement", io)
          .then(() => GameManager.deleteGame(gameId))
          .catch((err) => console.error("[socketHandler] draw endGame error:", err.message));
      } else {
        io.to(gameId).emit("drawDeclined", { by: playerColor });
      }
    });

    // ── Resign
    socket.on("resign", ({ gameId }) => {
      const game = GameManager.getGame(gameId);
      if (!game || game.ended) return;

      const playerColor = game.getPlayerColor(socket.id) || game.getColorByUserId(socket.user.id);
      if (!playerColor) return;

      const winnerColor = playerColor === "white" ? "black" : "white";
      const winnerId =
        winnerColor === "white" ? game.whitePlayer.userId : game.blackPlayer.userId;

      io.to(gameId).emit("gameOver", {
        status: "resign",
        winner: winnerColor,
      });

      GameManager.endGame(gameId, winnerId, "resign", io)
        .then(() => GameManager.deleteGame(gameId))
        .catch((err) => console.error("[socketHandler] resign endGame error:", err.message));
    });

    // ── Rematch after game over
    socket.on("offerRematch", ({ gameId }) => {
      const finished = GameManager.getFinishedGame(gameId);
      if (!finished) {
        socket.emit("rematchFailed", { message: "Match session expired" });
        return;
      }

      const isWhite = finished.whitePlayer.userId === socket.user.id;
      const isBlack = finished.blackPlayer.userId === socket.user.id;
      if (!isWhite && !isBlack) return;

      const myColour = isWhite ? "white" : "black";
      const oppUserId = isWhite ? finished.blackPlayer.userId : finished.whitePlayer.userId;
      const oppSocketId = onlineUsers.getSocketId(oppUserId);

      if (!oppSocketId) {
        socket.emit("rematchFailed", { message: "Opponent is no longer online" });
        return;
      }

      finished.rematchOffer = myColour;
      socket.emit("rematchSent");
      io.to(oppSocketId).emit("rematchOffered", { gameId, by: socket.user.username });
    });

    socket.on("respondRematch", async ({ gameId, accept }) => {
      const finished = GameManager.getFinishedGame(gameId);
      if (!finished || !finished.rematchOffer) {
        socket.emit("rematchFailed", { message: "Rematch offer expired" });
        return;
      }

      const isWhite = finished.whitePlayer.userId === socket.user.id;
      const isBlack = finished.blackPlayer.userId === socket.user.id;
      if (!isWhite && !isBlack) return;

      const myColour = isWhite ? "white" : "black";
      if (finished.rematchOffer === myColour) return; // Can't accept own offer

      const oppPlayer = finished.rematchOffer === "white" ? finished.whitePlayer : finished.blackPlayer;
      const oppSocketId = onlineUsers.getSocketId(oppPlayer.userId);
      finished.rematchOffer = null;

      if (!accept) {
        if (oppSocketId) io.to(oppSocketId).emit("rematchDeclined", { by: socket.user.username });
        return;
      }

      if (!oppSocketId || !io.sockets.sockets.get(oppSocketId)) {
        socket.emit("rematchFailed", { message: "Opponent went offline" });
        return;
      }

      // Swap colors from previous game
      const prevWhite = finished.whitePlayer;
      const prevBlack = finished.blackPlayer;
      const newWhite = {
        ...prevBlack,
        socketId: prevBlack.userId === socket.user.id ? socket.id : oppSocketId,
      };
      const newBlack = {
        ...prevWhite,
        socketId: prevWhite.userId === socket.user.id ? socket.id : oppSocketId,
      };

      const newGameId = uuidv4();
      try {
        await GameManager.createGame(
          newGameId,
          newWhite,
          newBlack,
          finished.timeControl,
          finished.format
        );
        MatchmakingQueue._emitMatchFound(io, {
          gameId: newGameId,
          format: finished.format,
          timeControl: finished.timeControl,
          players: { white: newWhite, black: newBlack },
        });
      } catch (err) {
        console.error("[Rematch] createGame failed:", err.message);
        socket.emit("rematchFailed", { message: "Failed to start rematch" });
      }
    });

    // ── Disconnect with 15s grace period for reconnection
    socket.on("disconnect", () => {
      console.log(`Player disconnected: ${socket.user?.username}`);

      if (socket.user?.id) {
        const wentOffline = onlineUsers.setOffline(socket.user.id, socket.id);
        if (wentOffline) {
          io.emit("friendStatusChanged", { userId: socket.user.id, isOnline: false });
        }
      }

      MatchmakingQueue.removePlayer(socket.id);

      const game = GameManager.getGameByPlayer(socket.id);
      if (!game || game.ended) return;

      const playerColor = game.getPlayerColor(socket.id);
      if (!playerColor) return;

      game.disconnected[playerColor] = true;
      io.to(game.gameId).emit("opponentDisconnected", {
        colour: playerColor,
        graceSeconds: Math.round(DISCONNECT_GRACE_MS / 1000),
      });

      game.clearDisconnectTimer(playerColor);
      game.disconnectTimers[playerColor] = setTimeout(() => {
        if (game.ended || !game.disconnected[playerColor]) return;

        const winnerColor = playerColor === "white" ? "black" : "white";
        const winnerId =
          winnerColor === "white" ? game.whitePlayer.userId : game.blackPlayer.userId;

        io.to(game.gameId).emit("opponentLeft", {
          message: "Opponent disconnected! You win!",
        });

        GameManager.endGame(game.gameId, winnerId, "disconnect", io)
          .then(() => GameManager.deleteGame(game.gameId))
          .catch((err) => console.error("[socketHandler] disconnect endGame error:", err.message));
      }, DISCONNECT_GRACE_MS);
    });
  });
};

export default socketHandler;
