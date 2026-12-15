export default function Square({
  square,
  isLight,
  isSelected,
  isLastMove,
  isCheck,
  isPremove,
  isDragTarget,
  legalMove, // null | "move" | "capture"
  rank,
  file,
  showRank,
  showFile,
  onPointerDown,
  children,
}) {
  // Warm Ivory × Muted Olive Architectural Board
  let bg = isLight ? "#EFE4CE" : "#84966A";

  if (isLastMove) {
    bg = isLight ? "#E2CA82" : "#9FAD6F";
  }
  if (isSelected) {
    bg = "#F2CE68";
  }
  if (isPremove) {
    bg = isLight ? "#8FA6B8" : "#5D778C";
  }

  const labelColor = isLight ? "#5B6B46" : "#EFE4CE";

  return (
    <div
      data-square={square}
      onPointerDown={onPointerDown}
      style={{ backgroundColor: bg }}
      className="relative w-full h-full flex items-center justify-center cursor-pointer select-none overflow-hidden transition-colors duration-100"
    >
      {/* Rank label (top-left of leftmost column) */}
      {showRank && (
        <span
          className="absolute top-[2px] left-[4px] font-mono-num text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none select-none z-10"
          style={{ color: labelColor, opacity: 0.92 }}
        >
          {rank}
        </span>
      )}

      {/* File label (bottom-right of bottom row) */}
      {showFile && (
        <span
          className="absolute bottom-[2px] right-[4px] font-mono-num text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none select-none z-10"
          style={{ color: labelColor, opacity: 0.92 }}
        >
          {file}
        </span>
      )}

      {/* King in check restrained radial highlight */}
      {isCheck && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              "radial-gradient(circle at center, rgba(201,91,83,0.92) 0%, rgba(180,62,56,0.58) 46%, rgba(145,42,38,0) 78%)",
          }}
        />
      )}

      {/* Drag hover outline */}
      {isDragTarget && (
        <div
          className="absolute inset-0 pointer-events-none z-20"
          style={{ boxShadow: "inset 0 0 0 3px rgba(243,235,221,0.82)" }}
        />
      )}

      {/* Legal Move Dot */}
      {legalMove === "move" && (
        <div
          className="absolute w-[28%] h-[28%] rounded-full pointer-events-none z-20"
          style={{ background: "rgba(36, 29, 23, 0.25)" }}
        />
      )}

      {/* Legal Capture Ring */}
      {legalMove === "capture" && (
        <div
          className="absolute inset-[6%] rounded-full pointer-events-none z-20 border-[5px] sm:border-[6px]"
          style={{ borderColor: "rgba(36, 29, 23, 0.25)" }}
        />
      )}

      {/* Piece */}
      <div className="relative z-10 w-full h-full flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}
