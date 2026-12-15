import { formatEvalScore, scoreToWhiteWinPct } from "./uciParser";

/**
 * Architectural Glass Evaluation Bar showing real-time Stockfish advantage
 * (Warm Ivory = White, Dark Walnut = Black), adapting smoothly when flipped.
 */
export default function EvalBar({ score, orientation = "white", vertical = true }) {
  const whitePct = scoreToWhiteWinPct(score);
  const label = formatEvalScore(score);
  const whiteAhead = score?.winner ? score.winner === "w" : (score?.value ?? 0) >= 0;

  if (!vertical) {
    // Compact horizontal bar for small mobile screens
    const fillPct = orientation === "white" ? whitePct : 100 - whitePct;
    return (
      <div className="w-full flex items-center gap-2.5">
        <div
          role="img"
          aria-label={`Engine evaluation ${label}`}
          className="flex-1 h-3 rounded-full cm-glass-inset overflow-hidden flex relative"
          style={{ backgroundColor: orientation === "white" ? "#241D17" : "#EFE4CE" }}
        >
          <div
            className="h-full transition-[width] duration-300 ease-out"
            style={{
              width: `${fillPct}%`,
              backgroundColor: orientation === "white" ? "#EFE4CE" : "#241D17",
            }}
          />
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#C5A46D]/45 pointer-events-none" />
        </div>
        <span
          className={`font-mono-num text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0 min-w-[46px] text-center ${
            whiteAhead
              ? "bg-[#EFE4CE] text-[#241D17] border-[#C5A46D]/50"
              : "bg-[#241D17] text-[#F3EBDD] border-[#F3EBDD]/22"
          }`}
        >
          {label}
        </span>
      </div>
    );
  }

  // Vertical bar positioned alongside the chessboard:
  // White side sits at bottom when orientation === "white", or at top when flipped.
  const isWhiteBottom = orientation === "white";

  return (
    <div
      role="img"
      aria-label={`Engine evaluation ${label}`}
      className="hidden lg:flex flex-col justify-between w-7 sm:w-8 self-stretch rounded-xl cm-glass-inset overflow-hidden relative select-none shrink-0"
      style={{ backgroundColor: "#241D17" }}
      title={`Stockfish Evaluation: ${label}`}
    >
      {/* White advantage fill */}
      <div
        className="w-full transition-[height] duration-300 ease-out"
        style={{
          height: `${whitePct}%`,
          backgroundColor: "#EFE4CE",
          marginTop: isWhiteBottom ? "auto" : "0",
          marginBottom: isWhiteBottom ? "0" : "auto",
        }}
      />

      {/* Center equality hairline */}
      <div className="absolute left-0 right-0 top-1/2 h-px bg-[#C5A46D]/45 pointer-events-none" />

      {/* Score label pinned to advantageous side */}
      <span
        className={`absolute left-0.5 right-0.5 text-center font-mono-num text-[10px] font-extrabold leading-tight py-0.5 rounded pointer-events-none ${
          whiteAhead
            ? isWhiteBottom
              ? "bottom-1.5 text-[#241D17]"
              : "top-1.5 text-[#241D17]"
            : isWhiteBottom
            ? "top-1.5 text-[#F3EBDD]"
            : "bottom-1.5 text-[#F3EBDD]"
        }`}
      >
        {label}
      </span>
    </div>
  );
}
