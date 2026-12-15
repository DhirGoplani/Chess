const STARTING_COUNTS = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const PIECE_ORDER = ["q", "r", "b", "n", "p"];
const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9 };

export function computeMaterialAndCaptures(chess) {
  const onBoard = { w: {}, b: {} };
  const mat = { w: 0, b: 0 };

  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      onBoard[sq.color][sq.type] = (onBoard[sq.color][sq.type] ?? 0) + 1;
      mat[sq.color] += PIECE_VALUES[sq.type] ?? 0;
    }
  }

  const capturedByWhite = []; // black pieces missing
  const capturedByBlack = []; // white pieces missing

  for (const t of PIECE_ORDER) {
    const missingBlack = Math.max(0, (STARTING_COUNTS[t] ?? 0) - (onBoard.b[t] ?? 0));
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(t);

    const missingWhite = Math.max(0, (STARTING_COUNTS[t] ?? 0) - (onBoard.w[t] ?? 0));
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(t);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: mat.w - mat.b,
    blackAdvantage: mat.b - mat.w,
  };
}
