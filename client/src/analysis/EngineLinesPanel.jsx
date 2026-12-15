import { IconCpu, IconZap } from "../components/Icons";
import { formatEvalScore } from "./uciParser";

/**
 * Displays live Stockfish 19 Multi-PV lines, depth indicator, best-move arrow toggle,
 * and full-game review scan trigger with semantic <progress> bar.
 */
export default function EngineLinesPanel({
  engineEnabled,
  onToggleEngine,
  engineReady,
  engineError,
  searching,
  liveEval,
  showArrow,
  onToggleArrow,
  reviewState,
  onStartReview,
  onCancelReview,
  hasMoves,
  onPlayEngineMove = null,
}) {
  const isReviewing = reviewState.status === "running";
  const pct =
    reviewState.total > 0
      ? Math.round((reviewState.progress / reviewState.total) * 100)
      : 0;

  return (
    <div className="rounded-2xl cm-glass-primary p-4 space-y-3">
      {/* Engine Header & Controls */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F3EBDD]/12">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg cm-glass-inset border-[#C5A46D]/40 text-[#C5A46D] flex items-center justify-center shrink-0">
            <IconCpu size={14} />
          </div>
          <div className="min-w-0">
            <div className="font-heading text-xs font-bold text-[#F3EBDD] flex items-center gap-1.5">
              <span>Stockfish 19</span>
              {engineEnabled && engineReady && (
                <span className="font-mono-num text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#84966A]/20 text-[#A6B58A] border border-[#84966A]/40">
                  d{liveEval.depth || 0}
                </span>
              )}
            </div>
            <p className="text-[10px] text-[#B8AD9D] truncate">
              {engineError
                ? "Engine unavailable"
                : !engineEnabled
                ? "Paused"
                : isReviewing
                ? "Scanning full game…"
                : !engineReady
                ? "Loading WASM…"
                : searching
                ? "Calculating lines…"
                : "Ready · Multi-PV 3"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleArrow}
            aria-pressed={showArrow}
            title="Toggle best-move arrow on board"
            className={`cm-btn px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
              showArrow
                ? "bg-[#C5A46D]/20 border-[#C5A46D]/55 text-[#C5A46D]"
                : "cm-glass-inset text-[#B8AD9D] hover:text-[#F3EBDD]"
            }`}
          >
            Arrow
          </button>
          <button
            type="button"
            onClick={onToggleEngine}
            aria-pressed={engineEnabled}
            className={`cm-btn px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
              engineEnabled
                ? "bg-[#84966A] border-[#A6B58A]/60 text-[#241D17]"
                : "cm-glass-inset text-[#B8AD9D] hover:text-[#F3EBDD]"
            }`}
          >
            {engineEnabled ? "On" : "Off"}
          </button>
        </div>
      </div>

      {/* Engine Error */}
      {engineError && (
        <div className="rounded-xl bg-[#C95B53]/15 border border-[#C95B53]/40 px-3 py-2 text-[11px] text-[#E8968F]">
          {engineError}
        </div>
      )}

      {/* Top 3 Multi-PV Lines */}
      {engineEnabled && !engineError && (
        <div className="space-y-1.5">
          {liveEval.lines.length === 0 ? (
            <div className="px-3 py-3 rounded-xl cm-glass-inset text-[11px] text-[#B8AD9D] text-center italic">
              {engineReady ? "Evaluating position…" : "Initializing Stockfish WASM…"}
            </div>
          ) : (
            liveEval.lines.map((line) => {
              const scoreText = formatEvalScore(line.score);
              const isWhiteBest = line.score?.winner
                ? line.score.winner === "w"
                : (line.score?.value ?? 0) >= 0;
              const lineText =
                line.sanText ||
                (line.score?.winner
                  ? `Checkmate · ${line.score.winner === "w" ? "White" : "Black"} wins`
                  : "—");
              const clickable = Boolean(onPlayEngineMove && line.firstMove && !isReviewing);
              const content = (
                <>
                  <span
                    className={`font-mono-num font-bold px-1.5 py-0.5 rounded shrink-0 min-w-[42px] text-center ${
                      isWhiteBest
                        ? "bg-[#EFE4CE] text-[#241D17]"
                        : "bg-[#241D17] text-[#F3EBDD] border border-[#F3EBDD]/20"
                    }`}
                  >
                    {scoreText}
                  </span>
                  <span className="font-mono-num text-[#F3EBDD]/90 leading-relaxed break-words text-left">
                    {lineText}
                  </span>
                </>
              );

              if (clickable) {
                return (
                  <button
                    key={line.multipv}
                    type="button"
                    onClick={() => onPlayEngineMove(line.firstMove)}
                    title={`Play ${line.firstSan || line.firstMove.from + line.firstMove.to} to explore this line`}
                    className="w-full flex items-start gap-2 px-2.5 py-2 rounded-xl cm-glass-inset text-[11px] hover:border-[#C5A46D]/45 hover:bg-[#F3EBDD]/[0.05] transition-colors cursor-pointer"
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={line.multipv}
                  className="flex items-start gap-2 px-2.5 py-2 rounded-xl cm-glass-inset text-[11px]"
                >
                  {content}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Full-Game Review Trigger / Progress */}
      {hasMoves && (
        <div className="pt-2 border-t border-[#F3EBDD]/12 space-y-2">
          {isReviewing ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span role="status" aria-live="polite" className="font-semibold text-[#C5A46D]">
                  Analyzing ply {reviewState.progress} / {reviewState.total} ({pct}%)
                </span>
                <button
                  type="button"
                  onClick={onCancelReview}
                  className="text-[#E8968F] hover:underline font-semibold cursor-pointer"
                >
                  Stop
                </button>
              </div>
              <progress
                aria-label="Full game analysis progress"
                value={reviewState.progress}
                max={Math.max(1, reviewState.total)}
                className="cm-progress w-full h-2"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={onStartReview}
              disabled={!!engineError}
              className="cm-btn w-full py-2.5 px-3 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <IconZap size={14} />
              <span>
                {reviewState.data ? "Re-run Full Game Review" : "Analyze Full Game (Accuracy & Blunders)"}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
