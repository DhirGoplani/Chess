import Logo from "./Logo";

export default function LoadingScreen({ message = "Loading..." }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#241D17]/88 backdrop-blur-xl text-[#F3EBDD] px-4">
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(197,164,109,0.11) 0%, rgba(132,150,106,0.05) 42%, transparent 72%)",
        }}
      />

      <div className="relative z-10 flex flex-col items-center cm-glass-primary rounded-2xl px-8 py-7">
        <div className="relative flex items-center justify-center w-24 h-24 mb-5">
          <div
            className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#84966A] border-r-[#C5A46D]/60 animate-spin"
            style={{ animationDuration: "1.4s" }}
          />
          <div
            className="absolute inset-2 rounded-full border-2 border-transparent border-b-[#F3EBDD]/20 animate-spin"
            style={{ animationDirection: "reverse", animationDuration: "2.2s" }}
          />
          <Logo size={44} showText={false} />
        </div>

        <h2 className="font-editorial text-xl font-bold tracking-tight text-[#F3EBDD] mb-1.5">
          Chess<span className="text-[#C5A46D]">Mate</span>
        </h2>
        <p className="text-xs font-medium tracking-wider uppercase text-[#B8AD9D]">
          {message}
        </p>
      </div>
    </div>
  );
}
