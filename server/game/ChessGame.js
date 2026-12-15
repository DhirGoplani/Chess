import { Chess } from "chess.js";

export const TIME_CONTROLS = {
  bullet: [{ label: "1 min", ms: 60000 }],
  blitz: [
    { label: "3 min", ms: 180000 },
    { label: "5 min", ms: 300000 },
  ],
  rapid: [
    { label: "10 min", ms: 600000 },
    { label: "15 min", ms: 900000 },
    { label: "30 min", ms: 1800000 },
  ],
};

class ChessGame {
  constructor(gameId, player1, player2, timeMs) {
    this.gameId = gameId;
    this.chess = new Chess();
    this.players = {
      white: player1,
      black: player2,
    };
    this.status = "playing";
    this.ended = false;
    this.moveHistory = [];
    this.lastMove = null;
    this.timeControl = timeMs;

    // Draw offers
    this.drawOffer = null;
    this.drawOfferMoveIndex = { white: -1, black: -1 };

    // Disconnect grace state
    this.disconnected = { white: false, black: false };
    this.disconnectTimers = { white: null, black: null };

    // Timer
    this.timers = {
      white: timeMs,
      black: timeMs,
    };
    this.activeColour = "white";
    this.timerInterval = null;
    this.onTimeout = null;
    this.lastTickTime = null;
  }

  startTimer(onTick, onTimeout) {
    this.stopTimer();
    this.onTimeout = onTimeout;
    this.lastTickTime = Date.now();

    this.timerInterval = setInterval(() => {
      if (this.ended) {
        this.stopTimer();
        return;
      }

      const now = Date.now();
      const elapsed = now - this.lastTickTime;
      this.lastTickTime = now;

      this.timers[this.activeColour] -= elapsed;

      if (this.timers[this.activeColour] <= 0) {
        this.timers[this.activeColour] = 0;
        this.stopTimer();
        if (this.onTimeout) this.onTimeout(this.activeColour);
        return;
      }

      if (onTick) onTick(this.timers);
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  switchTimer() {
    this.activeColour = this.activeColour === "white" ? "black" : "white";
    this.lastTickTime = Date.now();
  }

  makeMove(from, to, promotion = "q") {
    if (this.ended || this.status === "checkmate" || this.status === "draw") {
      return { success: false, message: "Game is already over" };
    }

    try {
      const move = this.chess.move({ from, to, promotion: promotion || undefined });
      if (!move) return { success: false, message: "Invalid move" };

      this.moveHistory.push(move.san);
      this.lastMove = { from, to };
      this.switchTimer();

      // Any move implicitly voids a pending draw offer
      this.drawOffer = null;

      let reason = null;
      if (this.chess.isCheckmate()) {
        this.status = "checkmate";
        reason = "checkmate";
      } else if (this.chess.isDraw()) {
        this.status = "draw";
        if (this.chess.isStalemate()) reason = "stalemate";
        else if (this.chess.isThreefoldRepetition()) reason = "repetition";
        else if (this.chess.isInsufficientMaterial()) reason = "insufficient";
        else if (typeof this.chess.isDrawByFiftyMoves === "function" && this.chess.isDrawByFiftyMoves()) {
          reason = "fifty-move";
        } else {
          reason = "draw";
        }
      } else if (this.chess.isCheck()) {
        this.status = "check";
      } else {
        this.status = "playing";
      }

      return {
        success: true,
        move,
        reason,
        board: this.chess.fen(),
        status: this.status,
        turn: this.chess.turn() === "w" ? "white" : "black",
        moveHistory: this.moveHistory,
        timers: this.timers,
      };
    } catch {
      return { success: false, message: "Invalid move" };
    }
  }

  getPgn(resultStr = "*") {
    try {
      const whiteName = this.whitePlayer?.username || "White";
      const blackName = this.blackPlayer?.username || "Black";
      this.chess.header(
        "Event", `ChessMate ${(this.format || "rapid").toUpperCase()}`,
        "Site", "ChessMate",
        "Date", new Date().toISOString().slice(0, 10),
        "White", whiteName,
        "Black", blackName,
        "Result", resultStr
      );
      return this.chess.pgn();
    } catch {
      return (this.moveHistory ?? []).join(" ");
    }
  }

  canOfferDraw(colour) {
    if (this.ended) return false;
    if (this.status !== "playing" && this.status !== "check") return false;
    if (this.drawOffer) return false;
    return this.moveHistory.length > this.drawOfferMoveIndex[colour];
  }

  offerDraw(colour) {
    if (!this.canOfferDraw(colour)) return false;
    this.drawOffer = colour;
    return true;
  }

  respondDraw(accept) {
    const offerColour = this.drawOffer;
    if (!offerColour) return null;

    if (accept) {
      this.status = "draw";
    } else {
      this.drawOfferMoveIndex[offerColour] = this.moveHistory.length;
    }

    this.drawOffer = null;
    return offerColour;
  }

  rebindPlayerSocket(colour, newSocketId) {
    this.players[colour] = newSocketId;
    if (colour === "white" && this.whitePlayer) {
      this.whitePlayer.socketId = newSocketId;
    } else if (colour === "black" && this.blackPlayer) {
      this.blackPlayer.socketId = newSocketId;
    }
  }

  clearDisconnectTimer(colour) {
    if (this.disconnectTimers[colour]) {
      clearTimeout(this.disconnectTimers[colour]);
      this.disconnectTimers[colour] = null;
    }
    this.disconnected[colour] = false;
  }

  clearAllDisconnectTimers() {
    this.clearDisconnectTimer("white");
    this.clearDisconnectTimer("black");
  }

  getPlayerColor(socketId) {
    if (this.players.white === socketId) return "white";
    if (this.players.black === socketId) return "black";
    return null;
  }

  getColorByUserId(userId) {
    if (this.whitePlayer?.userId === userId) return "white";
    if (this.blackPlayer?.userId === userId) return "black";
    return null;
  }

  getCurrentTurn() {
    return this.chess.turn() === "w" ? "white" : "black";
  }

  getLiveTimers() {
    const t = { ...this.timers };
    if (!this.ended && this.timerInterval && this.lastTickTime) {
      const elapsed = Date.now() - this.lastTickTime;
      t[this.activeColour] = Math.max(0, t[this.activeColour] - elapsed);
    }
    return t;
  }

  getBoardState() {
    return {
      board: this.chess.fen(),
      turn: this.getCurrentTurn(),
      status: this.status,
      moveHistory: this.moveHistory,
      lastMove: this.lastMove,
      players: this.players,
      timers: this.getLiveTimers(),
      drawOffer: this.drawOffer,
    };
  }
}

export default ChessGame;
