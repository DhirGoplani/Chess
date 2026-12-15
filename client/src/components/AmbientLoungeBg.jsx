/**
 * AmbientLoungeBg — Continuous GPU-composited Dark Walnut × Glassmorphic Chess Lounge backdrop.
 * Pure CSS transform/opacity motion wrapped in @media (prefers-reduced-motion: no-preference)
 * in index.css, with a static atmospheric fallback and pointer-events-none isolation.
 */
export default function AmbientLoungeBg() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      style={{
        background:
          "radial-gradient(ellipse 110% 80% at 15% 10%, #2D231B 0%, #241D17 42%, #20211D 78%, #181411 100%)",
      }}
    >
      {/* Subtle dark walnut woodgrain diagonal sheen */}
      <div
        className="absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "repeating-linear-gradient(112deg, rgba(243, 235, 221, 0.016) 0px, rgba(243, 235, 221, 0.016) 1px, transparent 1px, transparent 22px)",
        }}
      />

      {/* Faint architectural chessboard grid pattern with soft radial vignette */}
      <div
        className="absolute inset-0 opacity-[0.032]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Crect x='0' y='0' width='48' height='48' fill='%23F3EBDD'/%3E%3Crect x='48' y='48' width='48' height='48' fill='%23F3EBDD'/%3E%3C/svg%3E")`,
          backgroundSize: "96px 96px",
          WebkitMaskImage:
            "radial-gradient(ellipse 82% 72% at 50% 44%, rgba(0,0,0,0.85) 18%, transparent 86%)",
          maskImage:
            "radial-gradient(ellipse 82% 72% at 50% 44%, rgba(0,0,0,0.85) 18%, transparent 86%)",
        }}
      />

      {/* Slow drifting ambient light orbs (compositor-only translate3d + scale) */}
      <div
        className="cm-orb-gold absolute -top-[18%] -left-[8%] w-[62vw] max-w-[780px] aspect-square rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(197, 164, 109, 0.16) 0%, rgba(197, 164, 109, 0.045) 45%, transparent 72%)",
        }}
      />

      <div
        className="cm-orb-olive absolute -bottom-[22%] -right-[10%] w-[64vw] max-w-[820px] aspect-square rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(132, 150, 106, 0.16) 0%, rgba(132, 150, 106, 0.045) 46%, transparent 74%)",
        }}
      />

      <div
        className="cm-orb-ivory absolute top-[28%] left-[32%] w-[46vw] max-w-[580px] aspect-square rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(243, 235, 221, 0.07) 0%, rgba(166, 181, 138, 0.025) 44%, transparent 70%)",
        }}
      />

      {/* Slow architectural glass reflection band */}
      <div
        className="cm-light-reflection absolute -inset-y-1/2 -left-1/4 w-[150%] opacity-25"
        style={{
          background:
            "linear-gradient(108deg, transparent 36%, rgba(243, 235, 221, 0.045) 49%, rgba(197, 164, 109, 0.03) 52%, transparent 64%)",
        }}
      />

      {/* Faint translucent chess piece silhouettes — strictly behind foreground layers */}
      <svg
        viewBox="0 0 200 200"
        className="cm-float-knight hidden sm:block absolute -right-10 bottom-[6%] w-[300px] lg:w-[390px] h-auto text-[#F3EBDD]/[0.038]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M52 172h96v-14H52v14Zm10-14c2-22 14-38 26-50 8-8 14-14 14-24 0-5-3-9-8-10l-18 8c-9 3-17-2-18-11 0-7 5-13 13-18l24-15c8-5 14-12 18-20l8 12c19 4 36 22 40 48 3 19-3 44-16 64v16H62Z" />
        <circle cx="88" cy="54" r="3" fill="currentColor" />
      </svg>

      <svg
        viewBox="0 0 200 200"
        className="cm-float-king hidden md:block absolute -left-12 top-[12%] w-[250px] lg:w-[320px] h-auto text-[#C5A46D]/[0.042]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M100 22v22m-11-11h22M74 68c0-11 11-20 26-20s26 9 26 20c0 16-8 24-12 36l16 52H70l16-52c-4-12-12-20-12-36Zm-16 88h84v16H58v-16Z" />
      </svg>

      {/* Subtle architectural chess notation watermark */}
      <div className="hidden lg:flex items-center gap-4 absolute bottom-5 left-7 font-mono-num text-[11px] tracking-[0.28em] uppercase text-[#F3EBDD]/[0.08]">
        <span>1. e4 c5</span>
        <span>•</span>
        <span>2. Nf3 d6</span>
        <span>•</span>
        <span>3. d4</span>
      </div>
    </div>
  );
}
