/**
 * Full-Game Review Summary showing White/Black accuracy percentages,
 * move-quality breakdowns (Best, Inaccuracy, Mistake, Blunder), and clickable advantage graph.
 */
export default function GameReviewSummary({ reviewData, currentIdx, onSelectPly }) {
  if (!reviewData) return null;

  const { whiteAccuracy, blackAccuracy, counts, evalCurve } = reviewData;

  const width = 480;
  const height = 88;
  const midY = height / 2;

  const points = (evalCurve || []).map((pt, i) => {
    const x =
      evalCurve.length <= 1 ? width / 2 : (i / (evalCurve.length - 1)) * width;
    const y = (1 - pt.winPct / 100) * height;
    return { x, y, ply: pt.ply };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${midY} L ${points[0].x.toFixed(1)} ${midY} Z`
      : "";

  const activePoint =
    points.find((p) => p.ply === currentIdx) || points[0] || null;

  const rows = [
    { label: "Brilliant !!", w: counts.white.brilliant || 0, b: counts.black.brilliant || 0, color: "text-[#6BE3CE]" },
    { label: "Great !", w: counts.white.great || 0, b: counts.black.great || 0, color: "text-[#E5C992]" },
    { label: "Best / ★", w: counts.white.best + counts.white.excellent, b: counts.black.best + counts.black.excellent, color: "text-[#A6B58A]" },
    { label: "Inaccuracy ?!", w: counts.white.inaccuracy, b: counts.black.inaccuracy, color: "text-[#C5A46D]" },
    { label: "Mistake ?", w: counts.white.mistake, b: counts.black.mistake, color: "text-[#E5A776]" },
    { label: "Blunder ??", w: counts.white.blunder, b: counts.black.blunder, color: "text-[#E8968F]" },
  ];

  return (
    <div className="rounded-2xl cm-glass-primary p-4 space-y-3.5 animate-[fadeUp_0.25s_cubic-bezier(0.22,1,0.36,1)_both]">
      <div className="flex items-center justify-between">
        <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#B8AD9D]">
          Game Review
        </span>
        <span className="text-[10px] font-semibold text-[#C5A46D]">Click graph to jump</span>
      </div>

      {/* Accuracy Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-2.5 rounded-xl cm-glass-inset text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#B8AD9D]">
            ♔ White Accuracy
          </div>
          <div className="font-mono-num text-xl font-extrabold text-[#F3EBDD] mt-0.5">
            {whiteAccuracy}%
          </div>
        </div>
        <div className="p-2.5 rounded-xl cm-glass-inset text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#B8AD9D]">
            ♚ Black Accuracy
          </div>
          <div className="font-mono-num text-xl font-extrabold text-[#C5A46D] mt-0.5">
            {blackAccuracy}%
          </div>
        </div>
      </div>

      {/* Clickable Advantage Timeline */}
      {points.length > 1 && (
        <div className="rounded-xl cm-glass-inset p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-20 cursor-pointer overflow-visible"
            role="img"
            aria-label="Game advantage curve"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const idx = Math.round(ratio * (points.length - 1));
              onSelectPly?.(points[idx].ply);
            }}
          >
            <line
              x1="0"
              y1={midY}
              x2={width}
              y2={midY}
              stroke="rgba(243, 235, 221, 0.16)"
              strokeDasharray="3 3"
            />
            {areaPath && (
              <path d={areaPath} fill="rgba(239, 228, 206, 0.18)" />
            )}
            <path
              d={linePath}
              fill="none"
              stroke="#C5A46D"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {activePoint && (
              <>
                <line
                  x1={activePoint.x}
                  y1="0"
                  x2={activePoint.x}
                  y2={height}
                  stroke="#A6B58A"
                  strokeWidth="1.5"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="4"
                  fill="#F3EBDD"
                  stroke="#241D17"
                  strokeWidth="1.5"
                />
              </>
            )}
          </svg>
        </div>
      )}

      {/* Breakdown Table */}
      <div className="space-y-1 text-[11px]">
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-[1fr_36px_36px] items-center px-2 py-1 rounded-lg bg-[#241D17]/35"
          >
            <span className={`font-semibold ${r.color}`}>{r.label}</span>
            <span className="font-mono-num text-center font-bold text-[#F3EBDD]">{r.w}</span>
            <span className="font-mono-num text-center font-bold text-[#B8AD9D]">{r.b}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
