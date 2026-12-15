import { Chess } from "chess.js";

/**
 * Normalize Stockfish evaluation to White's point of view (+ = White better, - = Black better).
 */
export function normalizeScore(score, turn) {
  if (!score) return null;
  if (score.type === "mate" && score.value === 0) {
    return {
      type: "mate",
      value: 0,
      winner: turn === "b" ? "w" : "b",
    };
  }
  const mult = turn === "b" ? -1 : 1;
  return {
    type: score.type,
    value: score.value * mult,
  };
}

/**
 * Parse a single UCI `info` line from Stockfish.
 * Returns null if the line does not carry evaluation + PV info (e.g. currmove / hashfull).
 */
export function parseUciInfoLine(line, turn = "w") {
  if (!line || !line.startsWith("info ") || !line.includes(" score ")) return null;

  const depthMatch = line.match(/\bdepth (\d+)/);
  const multipvMatch = line.match(/\bmultipv (\d+)/);
  const cpMatch = line.match(/\bscore cp (-?\d+)/);
  const mateMatch = line.match(/\bscore mate (-?\d+)/);
  const pvMatch = line.match(/\bpv (.+)$/);

  if (!depthMatch || (!cpMatch && !mateMatch)) return null;

  const rawScore = mateMatch
    ? { type: "mate", value: parseInt(mateMatch[1], 10) }
    : { type: "cp", value: parseInt(cpMatch[1], 10) };

  const score = normalizeScore(rawScore, turn);
  const pvUci = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];

  return {
    depth: parseInt(depthMatch[1], 10),
    multipv: multipvMatch ? parseInt(multipvMatch[1], 10) : 1,
    score,
    pvUci,
  };
}

/**
 * Convert an array of UCI moves (e.g. ["e2e4", "c7c5", "e7e8q"]) into SAN notation using chess.js.
 */
export function uciLineToSan(fen, uciMoves = [], maxMoves = 8) {
  if (!fen || !Array.isArray(uciMoves) || uciMoves.length === 0) {
    return { sanMoves: [], sanText: "", firstMove: null };
  }

  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return { sanMoves: [], sanText: "", firstMove: null };
  }

  const sanMoves = [];
  let firstMove = null;
  const startMoveNum = chess.moveNumber();
  let moveNum = startMoveNum;
  let isWhiteTurn = chess.turn() === "w";
  const tokens = [];

  for (let i = 0; i < Math.min(uciMoves.length, maxMoves); i++) {
    const uci = uciMoves[i];
    if (!uci || uci.length < 4) break;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;

    try {
      const mv = chess.move({ from, to, ...(promotion ? { promotion } : {}) });
      if (!mv) break;

      if (i === 0) {
        firstMove = { from, to, uci };
      }
      sanMoves.push(mv.san);

      if (isWhiteTurn) {
        tokens.push(`${moveNum}. ${mv.san}`);
      } else {
        if (i === 0) {
          tokens.push(`${moveNum}... ${mv.san}`);
        } else {
          tokens.push(mv.san);
        }
        moveNum += 1;
      }
      isWhiteTurn = !isWhiteTurn;
    } catch {
      break;
    }
  }

  return {
    sanMoves,
    sanText: tokens.join(" "),
    firstMove,
  };
}

/**
 * Convert White-POV score to White's win percentage (0..100) using Lichess logistic curve.
 */
export function scoreToWhiteWinPct(score) {
  if (!score) return 50;
  if (score.type === "mate") {
    if (score.value === 0) {
      if (score.winner === "w") return 100;
      if (score.winner === "b") return 0;
      return 50;
    }
    return score.value > 0 ? 100 : 0;
  }
  const cp = Math.max(-1500, Math.min(1500, score.value));
  const raw = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  return Math.max(0, Math.min(100, raw));
}

/**
 * Format White-POV score into compact human-readable string (+1.4, -0.7, M3, -M2).
 */
export function formatEvalScore(score) {
  if (!score) return "0.0";
  if (score.type === "mate") {
    if (score.value === 0) {
      if (score.winner === "w") return "1-0";
      if (score.winner === "b") return "0-1";
      return "#";
    }
    return score.value > 0 ? `M${score.value}` : `-M${Math.abs(score.value)}`;
  }
  const pawns = score.value / 100;
  if (Math.abs(pawns) < 0.05) return "0.0";
  return pawns > 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * Static material balance from `color`'s perspective in pawn units.
 */
export function getMaterialBalance(fen, color = "w") {
  if (!fen) return 0;
  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return 0;
  }
  let white = 0;
  let black = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      const v = PIECE_VALUES[sq.type] || 0;
      if (sq.color === "w") white += v;
      else black += v;
    }
  }
  return color === "w" ? white - black : black - white;
}

/**
 * Check whether playing `playedUci` from `prevFen` -> `nextFen` offers a
 * genuine non-pawn piece sacrifice (`victimVal >= 3`, net material cost >= 1).
 */
export function detectPieceSacrifice(prevFen, nextFen, playedUci) {
  if (!prevFen || !nextFen || !playedUci || playedUci.length < 4) {
    return { isSacrifice: false, netCost: 0 };
  }

  let prevBoard;
  let nextBoard;
  try {
    prevBoard = new Chess(prevFen);
    nextBoard = new Chess(nextFen);
  } catch {
    return { isSacrifice: false, netCost: 0 };
  }

  if (nextBoard.isGameOver()) {
    return { isSacrifice: false, netCost: 0 };
  }

  const from = playedUci.slice(0, 2);
  const to = playedUci.slice(2, 4);
  if (!prevBoard.get(from)) {
    return { isSacrifice: false, netCost: 0 };
  }

  const capturedOnMove = prevBoard.get(to);
  const capturedOnMoveVal = capturedOnMove ? PIECE_VALUES[capturedOnMove.type] || 0 : 0;

  const oppCaps = nextBoard.moves({ verbose: true }).filter((m) => m.captured);
  let bestNetCost = 0;

  for (const cap of oppCaps) {
    const victim = nextBoard.get(cap.to);
    if (!victim) continue;
    const victimVal = PIECE_VALUES[victim.type] || 0;
    if (victimVal < 3) continue;

    const afterOppCap = new Chess(nextFen);
    const playedCap = afterOppCap.move({
      from: cap.from,
      to: cap.to,
      promotion: cap.promotion,
    });
    if (!playedCap) continue;

    const recaptures = afterOppCap
      .moves({ verbose: true })
      .filter((r) => r.to === cap.to && r.captured);

    const recaptureVal = recaptures.length > 0 ? PIECE_VALUES[playedCap.piece] || 0 : 0;
    const moveCredit = cap.to === to ? capturedOnMoveVal : 0;
    const netCost = victimVal - recaptureVal - moveCredit;

    if (netCost > bestNetCost) {
      bestNetCost = netCost;
    }
  }

  return {
    isSacrifice: bestNetCost >= 1,
    netCost: bestNetCost,
  };
}

/**
 * Classify a move's quality (including Chess.com-style Brilliant `!!` and Great `!`)
 * and compute Lichess-style per-move accuracy (0..100).
 */
export function classifyMove({
  prevScore,
  secondScore = null,
  nextScore,
  moverColor,
  playedUci,
  bestUci,
  prevFen = null,
  nextFen = null,
}) {
  const prevWhitePct = scoreToWhiteWinPct(prevScore);
  const nextWhitePct = scoreToWhiteWinPct(nextScore);

  const moverBefore = moverColor === "w" ? prevWhitePct : 100 - prevWhitePct;
  const moverAfter = moverColor === "w" ? nextWhitePct : 100 - nextWhitePct;
  const winLoss = Math.max(0, moverBefore - moverAfter);

  const prevMoverCp = prevScore?.type === "cp"
    ? (moverColor === "w" ? prevScore.value : -prevScore.value)
    : null;
  const nextMoverCp = nextScore?.type === "cp"
    ? (moverColor === "w" ? nextScore.value : -nextScore.value)
    : null;
  const cpLoss = prevMoverCp !== null && nextMoverCp !== null
    ? Math.max(0, prevMoverCp - nextMoverCp)
    : 0;

  const isTopEngineMove = Boolean(playedUci && bestUci && playedUci === bestUci);
  const effectiveLoss = isTopEngineMove
    ? 0
    : Math.max(winLoss, Math.min(40, cpLoss / 18));

  const accuracy = isTopEngineMove
    ? 100
    : Math.max(
        0,
        Math.min(100, 103.1668 * Math.exp(-0.04354 * effectiveLoss) - 3.1669)
      );

  let onlyMoveGap = 0;
  if (secondScore) {
    const secondWhitePct = scoreToWhiteWinPct(secondScore);
    const secondMoverPct = moverColor === "w" ? secondWhitePct : 100 - secondWhitePct;
    onlyMoveGap = Math.max(0, moverAfter - secondMoverPct);
  }

  // Brilliant (!!): Top-engine piece sacrifice leaving mover equal or winning,
  // not a trivial up-a-rook endgame simplification.
  if ((isTopEngineMove || winLoss <= 1.0) && moverAfter >= 55 && prevFen && nextFen) {
    const sac = detectPieceSacrifice(prevFen, nextFen, playedUci);
    if (sac.isSacrifice) {
      const materialBefore = getMaterialBalance(prevFen, moverColor);
      const createsMate = nextScore?.type === "mate" && prevScore?.type !== "mate";
      if (materialBefore <= 4 || onlyMoveGap >= 15 || createsMate) {
        return {
          tag: "brilliant",
          label: "Brilliant",
          symbol: "!!",
          badgeClass: "bg-[#2BB8A0]/20 text-[#6BE3CE] border-[#2BB8A0]/50",
          dotClass: "bg-[#2BB8A0]",
          winLoss,
          accuracy,
        };
      }
    }
  }

  // Great Move (!): Non-obvious only move that swings win probability >= 15% over 2nd best.
  if ((isTopEngineMove || winLoss <= 1.0) && moverAfter >= 45 && onlyMoveGap >= 15) {
    return {
      tag: "great",
      label: "Great",
      symbol: "!",
      badgeClass: "bg-[#C5A46D]/22 text-[#E5C992] border-[#C5A46D]/55",
      dotClass: "bg-[#C5A46D]",
      winLoss,
      accuracy,
    };
  }

  if (isTopEngineMove || winLoss <= 1.8) {
    return {
      tag: "best",
      label: "Best",
      symbol: "★",
      badgeClass: "bg-[#84966A]/22 text-[#A6B58A] border-[#84966A]/45",
      dotClass: "bg-[#84966A]",
      winLoss,
      accuracy,
    };
  }
  if (winLoss <= 4.5) {
    return {
      tag: "excellent",
      label: "Excellent",
      symbol: "✓",
      badgeClass: "bg-[#84966A]/15 text-[#A6B58A] border-[#84966A]/35",
      dotClass: "bg-[#A6B58A]",
      winLoss,
      accuracy,
    };
  }
  if (winLoss <= 8.5) {
    return {
      tag: "good",
      label: "Good",
      symbol: "✓",
      badgeClass: "bg-[#F3EBDD]/10 text-[#F3EBDD]/85 border-[#F3EBDD]/25",
      dotClass: "bg-[#F3EBDD]/70",
      winLoss,
      accuracy,
    };
  }
  if (winLoss <= 14.5) {
    return {
      tag: "inaccuracy",
      label: "Inaccuracy",
      symbol: "?!",
      badgeClass: "bg-[#C5A46D]/18 text-[#C5A46D] border-[#C5A46D]/45",
      dotClass: "bg-[#C5A46D]",
      winLoss,
      accuracy,
    };
  }
  if (winLoss <= 24) {
    return {
      tag: "mistake",
      label: "Mistake",
      symbol: "?",
      badgeClass: "bg-[#D98A4E]/18 text-[#E5A776] border-[#D98A4E]/45",
      dotClass: "bg-[#D98A4E]",
      winLoss,
      accuracy,
    };
  }

  return {
    tag: "blunder",
    label: "Blunder",
    symbol: "??",
    badgeClass: "bg-[#C95B53]/20 text-[#E8968F] border-[#C95B53]/50",
    dotClass: "bg-[#C95B53]",
    winLoss,
    accuracy,
  };
}

/**
 * Compute side accuracy (0..100) using a volatility-weighted + harmonic mean
 * blend so critical tactical swings & blunders weigh appropriately.
 */
export function computeGameAccuracy(moveGrades = [], evalCurve = [], moverColor = "w") {
  const sideMoves = moveGrades.filter((m) => m.moverColor === moverColor);
  if (sideMoves.length === 0) return 100;

  const winPcts = evalCurve.map((pt) => pt.winPct ?? 50);
  const windowSize = Math.max(2, Math.min(8, Math.floor(Math.max(1, winPcts.length - 1) / 8) || 2));

  let weightedSum = 0;
  let weightTotal = 0;
  let harmonicDenom = 0;

  for (const mv of sideMoves) {
    const center = mv.ply + 1;
    const start = Math.max(0, center - Math.floor(windowSize / 2));
    const end = Math.min(winPcts.length, start + windowSize);
    const slice = winPcts.slice(start, end);

    let weight = 1;
    if (slice.length > 1) {
      const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
      const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length;
      weight = Math.max(0.5, Math.min(12, Math.sqrt(variance)));
    }

    const acc = Math.max(0, Math.min(100, mv.accuracy));
    weightedSum += acc * weight;
    weightTotal += weight;
    harmonicDenom += 1 / Math.max(12, acc);
  }

  const weightedMean = weightTotal > 0 ? weightedSum / weightTotal : 100;
  const harmonicMean = sideMoves.length / harmonicDenom;

  return Math.round(Math.max(0, Math.min(100, (weightedMean + harmonicMean) / 2)));
}
