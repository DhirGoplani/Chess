export default function Logo({ size = 34, showText = true, className = "" }) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none group ${className}`}>
      <div
        className="relative flex items-center justify-center rounded-xl bg-[#302820]/80 border border-[#C5A46D]/45 shadow-[0_4px_14px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(243,235,221,0.12)] transition-transform duration-200 group-hover:scale-105 group-hover:border-[#C5A46D]/75"
        style={{ width: `${size}px`, height: `${size}px` }}
      >
        <span
          className="font-bold text-[#F3EBDD] leading-none"
          style={{ fontSize: `${Math.round(size * 0.62)}px` }}
        >
          ♞
        </span>
      </div>

      {showText && (
        <span
          className="font-editorial font-bold tracking-tight text-[#F3EBDD]"
          style={{ fontSize: `${Math.round(size * 0.58)}px` }}
        >
          Chess<span className="text-[#C5A46D]">Mate</span>
        </span>
      )}
    </div>
  );
}
