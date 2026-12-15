const PIECE_FILES = {
  wK: "wking",
  wQ: "wqueen",
  wR: "wrook",
  wB: "wbishop",
  wN: "wknight",
  wP: "wpawn",
  bK: "bking",
  bQ: "bqueen",
  bR: "brook",
  bB: "bbishop",
  bN: "bknight",
  bP: "bpawn",
};

export default function Piece({
  type,
  color,
  isDragging = false,
  isHidden = false,
  slideFrom = null,
}) {
  const code = `${color === "white" ? "w" : "b"}${type}`;
  const file = PIECE_FILES[code];
  if (!file) return null;

  const animStyle = slideFrom
    ? {
        "--slide-x": `${slideFrom.x}px`,
        "--slide-y": `${slideFrom.y}px`,
        animation: "pieceSlideFrom 165ms cubic-bezier(0.22, 1, 0.36, 1) both",
      }
    : undefined;

  return (
    <img
      src={`/${file}.png`}
      alt={`${color} ${type}`}
      draggable={false}
      style={animStyle}
      className={`w-[86%] h-[86%] object-contain select-none pointer-events-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)] ${
        isHidden ? "opacity-0" : "opacity-100"
      } ${isDragging ? "scale-110 drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]" : ""}`}
    />
  );
}
