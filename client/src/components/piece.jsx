const PIECE_FILES = {
  wK: "wks", wQ: "wqs", wR: "wrs", wB: "wbs", wN: "wkns", wP: "wps",
  bK: "bks", bQ: "bqs", bR: "brs", bB: "bbs", bN: "bkns", bP: "bps",
};

// Preload all pieces once so the first move doesn't flicker
if (typeof window !== "undefined") {
  Object.values(PIECE_FILES).forEach((f) => {
    new Image().src = `/pieces/${f}.webp`;
  });
}

export default function Piece({ type, color, isDragging = false }) {
  const code = `${color === "white" ? "w" : "b"}${type}`;
  const file = PIECE_FILES[code];
  if (!file) return null;

  return (
    <img
      src={`/pieces/${file}.webp`}
      width={160}
      height={160}
      alt={`${color} ${type}`}
      draggable={false}
      className={`
        w-[88%] h-[88%] object-contain select-none pointer-events-none
        drop-shadow-[0_3px_6px_rgba(0,0,0,0.5)]
        transition-transform duration-100
        ${isDragging ? "scale-110 opacity-80" : ""}
      `}
    />
  );
}