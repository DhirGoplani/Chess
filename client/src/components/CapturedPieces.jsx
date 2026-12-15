const PIECE_IMG = {
  wp: "wpawn",
  wn: "wknight",
  wb: "wbishop",
  wr: "wrook",
  wq: "wqueen",
  bp: "bpawn",
  bn: "bknight",
  bb: "bbishop",
  br: "brook",
  bq: "bqueen",
};

export default function CapturedPieces({ pieces = [], capturedColor = "black", advantage = 0 }) {
  const prefix = capturedColor === "white" ? "w" : "b";

  if (pieces.length === 0 && advantage <= 0) {
    return <div className="h-5" />;
  }

  return (
    <div className="flex items-center gap-1.5 min-h-[20px] flex-wrap">
      {pieces.length > 0 && (
        <div className="flex items-center -space-x-1">
          {pieces.map((p, idx) => {
            const file = PIECE_IMG[`${prefix}${p}`];
            if (!file) return null;
            return (
              <img
                key={`${p}-${idx}`}
                src={`/${file}.png`}
                alt={`${capturedColor} ${p}`}
                className="w-4 h-4 object-contain drop-shadow-sm select-none"
                draggable={false}
              />
            );
          })}
        </div>
      )}
      {advantage > 0 && (
        <span className="font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded cm-glass-inset text-[#C5A46D] leading-none">
          +{advantage}
        </span>
      )}
    </div>
  );
}
