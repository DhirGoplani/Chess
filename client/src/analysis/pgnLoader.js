import { Chess } from "chess.js";

const DEFAULT_START_FEN = new Chess().fen();

function hashString(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function inferTimeControlType(raw) {
  if (!raw) return "rapid";
  const baseStr = String(raw).split("+")[0];
  const baseSec = parseInt(baseStr, 10);
  if (!Number.isFinite(baseSec)) return "rapid";
  if (baseSec < 180) return "bullet";
  if (baseSec < 600) return "blitz";
  return "rapid";
}

function inferResultLabel(finalChess, rawResult) {
  if (finalChess.isCheckmate()) return "checkmate";
  if (finalChess.isStalemate()) return "stalemate";
  if (finalChess.isThreefoldRepetition()) return "threefold repetition";
  if (finalChess.isInsufficientMaterial()) return "insufficient material";
  if (finalChess.isDraw()) return "draw";
  if (rawResult === "1-0") return "white won";
  if (rawResult === "0-1") return "black won";
  if (rawResult === "1/2-1/2") return "draw";
  return "imported pgn";
}

/**
 * Parses a standard PGN string (e.g. from Chess.com or Lichess) into the
 * structured `gameMeta`, `moves`, and `initialFen` consumed by `AnalysisView`.
 */
export function parsePgnToAnalysisData(pgnText) {
  const trimmed = String(pgnText || "").trim();
  if (!trimmed) {
    throw new Error("Please paste a PGN game before analyzing.");
  }

  const parser = new Chess();
  try {
    parser.loadPgn(trimmed, { strict: false });
  } catch {
    throw new Error("Invalid PGN syntax. Please check the moves and headers.");
  }

  const headers = typeof parser.getHeaders === "function"
    ? parser.getHeaders()
    : typeof parser.header === "function"
    ? parser.header()
    : {};

  const verboseMoves = parser.history({ verbose: true });
  if (!verboseMoves || verboseMoves.length === 0) {
    throw new Error("No valid moves found in this PGN.");
  }

  const initialFen = headers.FEN || DEFAULT_START_FEN;
  const replay = new Chess(initialFen);
  const moves = [];

  for (let i = 0; i < verboseMoves.length; i++) {
    const mv = verboseMoves[i];
    const applied = replay.move({
      from: mv.from,
      to: mv.to,
      promotion: mv.promotion,
    });
    if (!applied) {
      throw new Error(`Unable to replay move #${i + 1} (${mv.san}).`);
    }
    moves.push({
      move_number: Math.floor(i / 2) + 1,
      colour: applied.color === "w" ? "white" : "black",
      from_square: applied.from,
      to_square: applied.to,
      promotion: applied.promotion || "",
      san: applied.san,
      fen: replay.fen(),
    });
  }

  const whiteName = headers.White && headers.White !== "?" ? headers.White : "White";
  const blackName = headers.Black && headers.Black !== "?" ? headers.Black : "Black";
  const resultLabel = inferResultLabel(replay, headers.Result);
  const gameType = inferTimeControlType(headers.TimeControl);

  const pgnId = `pgn_${hashString(trimmed)}`;

  return {
    pgnId,
    initialFen,
    moves,
    gameMeta: {
      white_username: whiteName,
      black_username: blackName,
      white_elo: headers.WhiteElo && headers.WhiteElo !== "?" ? headers.WhiteElo : null,
      black_elo: headers.BlackElo && headers.BlackElo !== "?" ? headers.BlackElo : null,
      game_type: gameType,
      result: resultLabel,
      pgn: trimmed,
      site: headers.Site || null,
      date: headers.Date || null,
      user_colour: "white",
    },
  };
}
