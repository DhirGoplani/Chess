import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Chess } from "chess.js";
import Navbar from "../components/Navbar";
import Board from "../components/board";
import CapturedPieces from "../components/CapturedPieces";
import LoadingScreen from "../components/LoadingScreen";
import { getApiUrl } from "../utils/apiUrl";
import { showToast } from "../utils/toast";
import { playMoveSound } from "../utils/sound";
import { computeMaterialAndCaptures } from "../utils/captured";
import { useStockfishAnalysis } from "./useStockfishAnalysis";
import { parsePgnToAnalysisData } from "./pgnLoader";
import { formatEvalScore } from "./uciParser";
import PgnImportCard from "./PgnImportCard";
import EvalBar from "./EvalBar";
import EngineLinesPanel from "./EngineLinesPanel";
import GameReviewSummary from "./GameReviewSummary";
import {
  IconArrowLeft,
  IconFlip,
  IconCopy,
  IconZap,
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
} from "../components/Icons";

const DEFAULT_START_FEN = new Chess().fen();

function buildVariationStep(baseFen, from, to, promotion) {
  try {
    const board = new Chess(baseFen);
    const moveNumber = board.moveNumber();
    const mv = board.move({ from, to, ...(promotion ? { promotion } : {}) });
    if (!mv) return null;
    return {
      step: {
        move_number: moveNumber,
        colour: mv.color === "w" ? "white" : "black",
        from_square: mv.from,
        to_square: mv.to,
        promotion: mv.promotion || "",
        san: mv.san,
        fen: board.fen(),
      },
      soundMeta: {
        isCheckmate: board.isCheckmate(),
        isCheck: board.isCheck(),
        isCapture: Boolean(mv.captured),
      },
    };
  } catch {
    return null;
  }
}

function AnalysisWorkspace({
  analysisId,
  gameMeta,
  moves,
  initialFen,
  onOpenImporter,
}) {
  const navigate = useNavigate();

  const [currentIdx, setCurrentIdx] = useState(-1);
  const [flipped, setFlipped] = useState(() => gameMeta?.user_colour === "black");
  const [showArrow, setShowArrow] = useState(true);
  const [showBest, setShowBest] = useState(true);
  const [variation, setVariation] = useState(null);
  const moveListRef = useRef(null);

  const isExploring = Boolean(variation && variation.steps?.length > 0);
  const activeVarStep = isExploring ? variation.steps[variation.stepIdx] : null;

  const prevFen = useMemo(() => {
    if (isExploring) {
      if (variation.stepIdx > 0) {
        return variation.steps[variation.stepIdx - 1]?.fen || null;
      }
      if (variation.branchPly >= 0) {
        return moves[variation.branchPly]?.fen || null;
      }
      return initialFen || DEFAULT_START_FEN;
    }
    if (currentIdx < 0) return null;
    if (currentIdx === 0) return initialFen || DEFAULT_START_FEN;
    return moves[currentIdx - 1]?.fen || null;
  }, [isExploring, variation, currentIdx, moves, initialFen]);

  const chess = useMemo(() => {
    if (activeVarStep?.fen) {
      return new Chess(activeVarStep.fen);
    }
    const c = initialFen ? new Chess(initialFen) : new Chess();
    if (currentIdx >= 0 && moves[currentIdx]) {
      c.load(moves[currentIdx].fen);
    }
    return c;
  }, [activeVarStep, currentIdx, moves, initialFen]);

  const currentFen = useMemo(() => chess.fen(), [chess]);

  const {
    engineEnabled,
    toggleEngine,
    engineReady,
    engineError,
    searching,
    liveEval,
    fenEvalCache,
    reviewState,
    runFullGameReview,
    cancelReview,
  } = useStockfishAnalysis({
    gameId: analysisId,
    fen: currentFen,
    prevFen,
    moves,
    initialFen,
  });

  const goToStart = useCallback(() => {
    setVariation(null);
    setCurrentIdx(-1);
  }, []);

  const goToPrev = useCallback(() => {
    if (variation) {
      if (variation.stepIdx > 0) {
        setVariation({ ...variation, stepIdx: variation.stepIdx - 1 });
      } else {
        setCurrentIdx(variation.branchPly);
        setVariation(null);
      }
      return;
    }
    setCurrentIdx((i) => Math.max(-1, i - 1));
  }, [variation]);

  const goToNext = useCallback(() => {
    if (variation) {
      if (variation.stepIdx < variation.steps.length - 1) {
        setVariation({ ...variation, stepIdx: variation.stepIdx + 1 });
      }
      return;
    }
    setCurrentIdx((i) => Math.min(moves.length - 1, i + 1));
  }, [variation, moves.length]);

  const goToEnd = useCallback(() => {
    setVariation(null);
    setCurrentIdx(moves.length - 1);
  }, [moves.length]);

  const handleSelectMainPly = useCallback((ply) => {
    setVariation(null);
    setCurrentIdx(ply);
  }, []);

  const exitVariation = useCallback(() => {
    if (!variation) return;
    setCurrentIdx(variation.returnPly ?? variation.branchPly);
    setVariation(null);
  }, [variation]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToNext();
      } else if (e.key === "Home") {
        e.preventDefault();
        goToStart();
      } else if (e.key === "End") {
        e.preventDefault();
        goToEnd();
      } else if (e.key === "Escape" && variation) {
        e.preventDefault();
        exitVariation();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goToStart, goToPrev, goToNext, goToEnd, variation, exitVariation]);

  useEffect(() => {
    const container = moveListRef.current;
    if (!container || currentIdx < 0) return;
    const activeBtn = container.querySelector(`[data-ply="${currentIdx}"]`);
    if (!activeBtn) return;

    // Scroll only inside the Move List box so page/window scroll never jumps down.
    const btnRect = activeBtn.getBoundingClientRect();
    const boxRect = container.getBoundingClientRect();
    if (btnRect.top < boxRect.top) {
      container.scrollTop -= boxRect.top - btnRect.top + 4;
    } else if (btnRect.bottom > boxRect.bottom) {
      container.scrollTop += btnRect.bottom - boxRect.bottom + 4;
    }
  }, [currentIdx]);

  const handleCopyPgn = () => {
    const text =
      gameMeta?.pgn ||
      moves
        .reduce((acc, m, idx) => {
          if (idx % 2 === 0) acc.push(`${Math.floor(idx / 2) + 1}. ${m.san}`);
          else acc[acc.length - 1] += ` ${m.san}`;
          return acc;
        }, [])
        .join(" ");
    if (!text) return;
    navigator.clipboard.writeText(text).then(
      () => showToast("PGN copied to clipboard", "success"),
      () => showToast("Unable to copy PGN", "error")
    );
  };

  const lastMove = isExploring && activeVarStep
    ? { from: activeVarStep.from_square, to: activeVarStep.to_square }
    : currentIdx >= 0 && moves[currentIdx]
    ? { from: moves[currentIdx].from_square, to: moves[currentIdx].to_square }
    : null;

  const pairedMoves = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairedMoves.push([moves[i], moves[i + 1]]);
  }

  const orientation = flipped ? "black" : "white";
  const topColour = orientation === "white" ? "black" : "white";
  const bottomColour = orientation;

  const material = computeMaterialAndCaptures(chess);
  const capsFor = (c) =>
    c === "white"
      ? { pieces: material.capturedByWhite, adv: material.whiteAdvantage, capturedColor: "black" }
      : { pieces: material.capturedByBlack, adv: material.blackAdvantage, capturedColor: "white" };

  const playerLabel = (colour) => {
    if (!gameMeta) return colour === "white" ? "White" : "Black";
    return colour === "white" ? gameMeta.white_username : gameMeta.black_username;
  };

  const playerElo = (colour) => {
    if (!gameMeta) return null;
    return colour === "white" ? gameMeta.white_elo : gameMeta.black_elo;
  };

  const gradesByPly = reviewState.data?.moveGrades || [];
  const currentGrade = !isExploring && currentIdx >= 0 ? gradesByPly[currentIdx] : null;
  const activeHintArrow =
    engineEnabled && showArrow && liveEval.bestMove ? liveEval.bestMove : null;

  const playedMoveObj = isExploring
    ? activeVarStep
    : currentIdx >= 0
    ? moves[currentIdx]
    : null;
  const playedUci = playedMoveObj
    ? `${playedMoveObj.from_square || ""}${playedMoveObj.to_square || ""}${playedMoveObj.promotion || ""}`
    : null;
  const cachedPrevEval = prevFen ? fenEvalCache[prevFen] : null;
  const bestForPlayedPly = !isExploring && currentGrade?.bestUci
    ? {
        bestUci: currentGrade.bestUci,
        bestSan: currentGrade.bestSan || cachedPrevEval?.bestSan || null,
      }
    : cachedPrevEval?.bestUci
    ? {
        bestUci: cachedPrevEval.bestUci,
        bestSan: cachedPrevEval.bestSan || null,
      }
    : null;

  const bestPlayedMoveDiffers = Boolean(
    bestForPlayedPly?.bestUci &&
      playedUci &&
      bestForPlayedPly.bestUci !== playedUci &&
      prevFen
  );

  const handleExploreMove = useCallback(
    (from, to, promotion) => {
      if (reviewState.status === "running") return false;
      const built = buildVariationStep(currentFen, from, to, promotion);
      if (!built) return false;

      playMoveSound(built.soundMeta);

      if (variation) {
        const truncated = variation.steps.slice(0, variation.stepIdx + 1);
        const nextSteps = [...truncated, built.step];
        setVariation({
          ...variation,
          steps: nextSteps,
          stepIdx: nextSteps.length - 1,
        });
      } else {
        setVariation({
          branchPly: currentIdx,
          returnPly: currentIdx,
          steps: [built.step],
          stepIdx: 0,
        });
      }
      return true;
    },
    [reviewState.status, currentFen, variation, currentIdx]
  );

  const handleToggleBest = () => {
    setShowBest((prev) => {
      const next = !prev;
      if (next) {
        if (!engineEnabled) toggleEngine();
        setShowArrow(true);
      }
      return next;
    });
  };

  const handlePreviewBest = () => {
    if (!bestForPlayedPly?.bestUci || !prevFen) return;
    const uci = bestForPlayedPly.bestUci;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    const built = buildVariationStep(prevFen, from, to, promotion);
    if (!built) return;

    playMoveSound(built.soundMeta);

    if (isExploring) {
      const truncated = variation.steps.slice(0, variation.stepIdx);
      const nextSteps = [...truncated, built.step];
      setVariation({
        ...variation,
        steps: nextSteps,
        stepIdx: nextSteps.length - 1,
      });
    } else {
      const prevIdx = currentIdx - 1;
      setVariation({
        branchPly: prevIdx,
        returnPly: currentIdx,
        steps: [built.step],
        stepIdx: 0,
      });
      setCurrentIdx(prevIdx);
    }
  };

  return (
    <main className="cm-page-enter w-full max-w-6xl mx-auto px-3 sm:px-6 py-6 space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/history")}
            className="cm-btn px-3 py-2 rounded-xl cm-glass-inset text-xs font-semibold text-[#F3EBDD] hover:border-[#F3EBDD]/25 flex items-center gap-1.5 cursor-pointer"
          >
            <IconArrowLeft size={14} /> History
          </button>
          <div>
            <h1 className="font-editorial text-xl sm:text-2xl font-bold text-[#F3EBDD]">
              {gameMeta ? `${gameMeta.white_username} vs ${gameMeta.black_username}` : "Game Analysis"}
            </h1>
            {gameMeta && (
              <p className="text-xs text-[#B8AD9D] capitalize">
                {gameMeta.game_type} · {gameMeta.result?.replace(/_/g, " ") || "Completed"}
                {gameMeta.site ? ` · ${gameMeta.site}` : ""}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenImporter}
            className="cm-btn px-3 py-2 rounded-xl cm-glass-inset hover:border-[#C5A46D]/45 text-xs font-semibold text-[#C5A46D] flex items-center gap-1.5 cursor-pointer"
          >
            <IconZap size={14} /> Import PGN
          </button>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="cm-btn px-3 py-2 rounded-xl cm-glass-inset hover:border-[#F3EBDD]/25 text-xs font-semibold text-[#F3EBDD] flex items-center gap-1.5 cursor-pointer"
          >
            <IconFlip size={14} /> Flip Board
          </button>
          <button
            type="button"
            onClick={handleCopyPgn}
            className="cm-btn px-3 py-2 rounded-xl bg-[#84966A]/20 border border-[#84966A]/50 hover:bg-[#84966A]/30 text-xs font-semibold text-[#A6B58A] flex items-center gap-1.5 cursor-pointer"
          >
            <IconCopy size={14} /> Copy PGN
          </button>
        </div>
      </div>

      {/* Eval Bar + Board + Engine & Move List */}
      <div className="flex flex-col lg:flex-row items-center lg:items-start justify-center gap-5">
        {/* Board + Eval Column */}
        <div className="w-full max-w-[540px] flex items-stretch gap-2.5">
          {engineEnabled && (
            <EvalBar score={liveEval.score} orientation={orientation} vertical={true} />
          )}

          <div className="flex-1 min-w-0 flex flex-col gap-2">
            {engineEnabled && (
              <div className="lg:hidden">
                <EvalBar score={liveEval.score} orientation={orientation} vertical={false} />
              </div>
            )}

            {/* Top Player */}
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl cm-glass-player">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base text-[#F3EBDD]">{topColour === "white" ? "♔" : "♚"}</span>
                <span className="font-heading text-sm font-bold text-[#F3EBDD] truncate">
                  {playerLabel(topColour)}
                </span>
                {playerElo(topColour) && (
                  <span className="font-mono-num text-[11px] font-semibold text-[#C5A46D] shrink-0">
                    ({playerElo(topColour)})
                  </span>
                )}
              </div>
              <CapturedPieces
                pieces={capsFor(topColour).pieces}
                capturedColor={capsFor(topColour).capturedColor}
                advantage={capsFor(topColour).adv}
              />
            </div>

            <Board
              chess={chess}
              playerColour={chess.turn() === "w" ? "white" : "black"}
              orientation={orientation}
              onMove={handleExploreMove}
              lastMove={lastMove}
              hintArrow={activeHintArrow}
              readOnly={reviewState.status === "running"}
              size={520}
            />

            {/* Bottom Player */}
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl cm-glass-player">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base text-[#F3EBDD]">{bottomColour === "white" ? "♔" : "♚"}</span>
                <span className="font-heading text-sm font-bold text-[#F3EBDD] truncate">
                  {playerLabel(bottomColour)}
                </span>
                {playerElo(bottomColour) && (
                  <span className="font-mono-num text-[11px] font-semibold text-[#C5A46D] shrink-0">
                    ({playerElo(bottomColour)})
                  </span>
                )}
              </div>
              <CapturedPieces
                pieces={capsFor(bottomColour).pieces}
                capturedColor={capsFor(bottomColour).capturedColor}
                advantage={capsFor(bottomColour).adv}
              />
            </div>

            {/* Playback Controls + Interactive Exploration & Best Move Bar */}
            <div className="rounded-xl cm-glass-card p-2 sm:p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={goToStart}
                    disabled={!isExploring && currentIdx === -1}
                    aria-label="Start position"
                    className="cm-btn w-8 h-8 sm:w-9 sm:h-9 rounded-lg cm-glass-inset flex items-center justify-center text-[#F3EBDD] hover:border-[#F3EBDD]/25 disabled:opacity-35 cursor-pointer"
                  >
                    <IconChevronsLeft size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={goToPrev}
                    disabled={!isExploring && currentIdx === -1}
                    aria-label="Previous move"
                    className="cm-btn w-8 h-8 sm:w-9 sm:h-9 rounded-lg cm-glass-inset flex items-center justify-center text-[#F3EBDD] hover:border-[#F3EBDD]/25 disabled:opacity-35 cursor-pointer"
                  >
                    <IconChevronLeft size={15} />
                  </button>
                </div>

                <div className="flex items-center justify-center gap-1.5 min-w-0 flex-1">
                  {isExploring ? (
                    <span className="font-mono-num text-[11px] sm:text-xs font-bold text-[#E5C992] whitespace-nowrap">
                      <span className="hidden sm:inline">Exploring </span>+{variation.stepIdx + 1} / {variation.steps.length}
                    </span>
                  ) : (
                    <span className="font-mono-num text-[11px] sm:text-xs font-semibold text-[#B8AD9D] whitespace-nowrap">
                      {currentIdx === -1 ? "Start" : `Ply ${currentIdx + 1}/${moves.length}`}
                    </span>
                  )}
                  {currentGrade && (
                    <span
                      className={`hidden sm:inline-flex px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${currentGrade.badgeClass}`}
                    >
                      {currentGrade.symbol} {currentGrade.label}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleBest}
                    aria-pressed={showBest}
                    title="Display engine best move after each move"
                    className={`cm-btn h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      showBest
                        ? "bg-[#C5A46D]/22 border-[#C5A46D]/60 text-[#E5C992]"
                        : "cm-glass-inset text-[#B8AD9D] hover:text-[#F3EBDD]"
                    }`}
                  >
                    <span>★</span>
                    <span>Best</span>
                  </button>
                  <button
                    type="button"
                    onClick={goToNext}
                    disabled={
                      isExploring
                        ? variation.stepIdx >= variation.steps.length - 1
                        : currentIdx >= moves.length - 1
                    }
                    aria-label="Next move"
                    className="cm-btn w-8 h-8 sm:w-9 sm:h-9 rounded-lg cm-glass-inset flex items-center justify-center text-[#F3EBDD] hover:border-[#F3EBDD]/25 disabled:opacity-35 cursor-pointer"
                  >
                    <IconChevronRight size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={goToEnd}
                    disabled={!isExploring && currentIdx >= moves.length - 1}
                    aria-label="Final position"
                    className="cm-btn w-8 h-8 sm:w-9 sm:h-9 rounded-lg cm-glass-inset flex items-center justify-center text-[#F3EBDD] hover:border-[#F3EBDD]/25 disabled:opacity-35 cursor-pointer"
                  >
                    <IconChevronsRight size={15} />
                  </button>
                </div>
              </div>

              {currentGrade && (
                <div className="sm:hidden flex items-center justify-center">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-md border text-[10px] font-bold ${currentGrade.badgeClass}`}
                  >
                    {playedMoveObj?.san} · {currentGrade.symbol} {currentGrade.label}
                  </span>
                </div>
              )}

              {isExploring && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#C5A46D]/12 border border-[#C5A46D]/35 text-[11px]">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="text-[#C5A46D] font-bold shrink-0">Line:</span>
                    {variation.steps.map((st, idx) => (
                      <button
                        key={`${idx}-${st.san}`}
                        type="button"
                        onClick={() => setVariation({ ...variation, stepIdx: idx })}
                        className={`font-mono-num px-1.5 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                          idx === variation.stepIdx
                            ? "bg-[#C5A46D] text-[#241D17] font-bold"
                            : "bg-[#241D17]/60 text-[#F3EBDD]/85 hover:text-[#F3EBDD]"
                        }`}
                      >
                        {st.colour === "white"
                          ? `${st.move_number}. ${st.san}`
                          : idx === 0
                          ? `${st.move_number}... ${st.san}`
                          : st.san}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={exitVariation}
                    className="cm-btn px-2 py-0.5 rounded bg-[#241D17]/75 border border-[#C5A46D]/50 text-[#E5C992] font-bold text-[10px] hover:bg-[#241D17] cursor-pointer shrink-0 ml-auto"
                  >
                    Back to Game
                  </button>
                </div>
              )}

              {showBest && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg cm-glass-inset text-[11px]"
                >
                  {!engineEnabled ? (
                    <span className="text-[#B8AD9D] italic">Engine paused</span>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(isExploring || currentIdx >= 0) && playedMoveObj ? (
                          bestForPlayedPly ? (
                            bestPlayedMoveDiffers ? (
                              <>
                                <span className="text-[#B8AD9D]">
                                  Best instead of{" "}
                                  <span className="font-mono-num text-[#F3EBDD] font-semibold">
                                    {playedMoveObj.san}
                                  </span>
                                  :
                                </span>
                                <span className="font-mono-num font-bold text-[#E5C992]">
                                  {bestForPlayedPly.bestSan || bestForPlayedPly.bestUci}
                                </span>
                                <button
                                  type="button"
                                  onClick={handlePreviewBest}
                                  className="cm-btn px-2 py-0.5 rounded bg-[#84966A]/22 border border-[#84966A]/55 text-[#A6B58A] font-bold text-[10px] hover:bg-[#84966A]/35 cursor-pointer"
                                >
                                  Show {bestForPlayedPly.bestSan || "Best"}
                                </button>
                              </>
                            ) : (
                              <span className="text-[#A6B58A] font-semibold">
                                ✓{" "}
                                <span className="font-mono-num font-bold">
                                  {playedMoveObj.san}
                                </span>{" "}
                                was Engine Best
                              </span>
                            )
                          ) : (
                            <span className="text-[#B8AD9D]">
                              Checking best move for{" "}
                              <span className="font-mono-num">{playedMoveObj.san}</span>…
                            </span>
                          )
                        ) : (
                          <span className="text-[#B8AD9D]">Drag or click pieces to explore</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 ml-auto font-mono-num">
                        {liveEval.score?.winner ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#EFE4CE] text-[#241D17] font-bold text-[10px]">
                            {formatEvalScore(liveEval.score)} · Checkmate
                          </span>
                        ) : liveEval.bestSan ? (
                          <span className="text-[#B8AD9D]">
                            Next Best:{" "}
                            <span className="font-bold text-[#F3EBDD]">{liveEval.bestSan}</span>{" "}
                            <span className="text-[#C5A46D]">
                              ({formatEvalScore(liveEval.score)})
                            </span>
                          </span>
                        ) : (
                          <span className="text-[#B8AD9D] italic">Calculating…</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Stockfish Engine + Review Summary + Move List */}
        <aside className="w-full max-w-[540px] lg:w-88 shrink-0 flex flex-col gap-3">
          <EngineLinesPanel
            engineEnabled={engineEnabled}
            onToggleEngine={toggleEngine}
            engineReady={engineReady}
            engineError={engineError}
            searching={searching}
            liveEval={liveEval}
            showArrow={showArrow}
            onToggleArrow={() => setShowArrow((s) => !s)}
            reviewState={reviewState}
            onStartReview={runFullGameReview}
            onCancelReview={cancelReview}
            hasMoves={moves.length > 0}
            onPlayEngineMove={(firstMove) =>
              handleExploreMove(
                firstMove.from,
                firstMove.to,
                firstMove.uci?.length > 4 ? firstMove.uci[4] : undefined
              )
            }
          />

          <GameReviewSummary
            reviewData={reviewState.data}
            currentIdx={currentIdx}
            onSelectPly={handleSelectMainPly}
          />

          <div className="rounded-2xl cm-glass-primary p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#F3EBDD]/12">
              <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#B8AD9D]">
                Move List
              </span>
              <span className="font-mono-num text-[11px] text-[#B8AD9D]">
                Use ← / → keys
              </span>
            </div>

            <div ref={moveListRef} className="max-h-64 lg:max-h-[300px] overflow-y-auto space-y-1 pr-1">
              {pairedMoves.length === 0 ? (
                <p className="text-xs text-[#B8AD9D] text-center py-8 italic">
                  No moves recorded for this game.
                </p>
              ) : (
                pairedMoves.map(([w, b], i) => {
                  const whiteIdx = i * 2;
                  const blackIdx = i * 2 + 1;
                  const wGrade = gradesByPly[whiteIdx];
                  const bGrade = gradesByPly[blackIdx];

                  return (
                    <div
                      key={i}
                      className="grid grid-cols-[28px_1fr_1fr] gap-1.5 text-xs font-mono-num items-center"
                    >
                      <span className="text-[#B8AD9D] font-semibold pl-1">{i + 1}.</span>
                      <button
                        type="button"
                        data-ply={whiteIdx}
                        onClick={() => handleSelectMainPly(whiteIdx)}
                        className={`text-left px-2 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                          !isExploring && currentIdx === whiteIdx
                            ? "bg-[#84966A]/28 text-[#A6B58A] font-bold"
                            : "text-[#F3EBDD] hover:bg-[#F3EBDD]/[0.06]"
                        }`}
                      >
                        <span className="truncate">{w?.san}</span>
                        {wGrade && wGrade.tag !== "good" && (
                          <span className={`px-1 rounded text-[9px] font-bold border shrink-0 ${wGrade.badgeClass}`}>
                            {wGrade.symbol}
                          </span>
                        )}
                      </button>
                      {b ? (
                        <button
                          type="button"
                          data-ply={blackIdx}
                          onClick={() => handleSelectMainPly(blackIdx)}
                          className={`text-left px-2 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                            !isExploring && currentIdx === blackIdx
                              ? "bg-[#84966A]/28 text-[#A6B58A] font-bold"
                              : "text-[#F3EBDD]/85 hover:bg-[#F3EBDD]/[0.06]"
                          }`}
                        >
                          <span className="truncate">{b.san}</span>
                          {bGrade && bGrade.tag !== "good" && (
                            <span className={`px-1 rounded text-[9px] font-bold border shrink-0 ${bGrade.badgeClass}`}>
                              {bGrade.symbol}
                            </span>
                          )}
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function AnalysisView({ gameId }) {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const [dbGame, setDbGame] = useState(null);
  const [pgnGame, setPgnGame] = useState(null);
  const [showImporter, setShowImporter] = useState(!gameId);
  const [loading, setLoading] = useState(Boolean(gameId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!gameId) return;

    let active = true;

    fetch(`${getApiUrl()}/api/games/${gameId}/moves`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Failed to load game");
        return data;
      })
      .then((data) => {
        if (!active) return;
        setDbGame({
          analysisId: gameId,
          gameMeta: data.game || null,
          moves: data.moves || [],
          initialFen: undefined,
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [gameId, token]);

  const handleImportPgn = (pgnText) => {
    const parsed = parsePgnToAnalysisData(pgnText);
    setPgnGame({
      analysisId: parsed.pgnId,
      gameMeta: parsed.gameMeta,
      moves: parsed.moves,
      initialFen: parsed.initialFen,
    });
    setError("");
    setShowImporter(false);
  };

  if (loading) {
    return <LoadingScreen message="Loading game analysis..." />;
  }

  const activeGame = pgnGame || dbGame;

  if (error && !pgnGame) {
    return (
      <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl cm-glass-primary p-8 text-center space-y-4">
            <h1 className="font-heading text-xl font-bold text-[#E8968F]">Unable to load analysis</h1>
            <p className="text-xs text-[#B8AD9D]">{error}</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate("/history")}
                className="cm-btn px-4 py-2.5 rounded-xl cm-glass-inset text-xs font-semibold text-[#F3EBDD] cursor-pointer"
              >
                ← Back to History
              </button>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setShowImporter(true);
                  navigate("/analysis");
                }}
                className="cm-btn px-4 py-2.5 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs cursor-pointer"
              >
                Import PGN Instead
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      <Navbar />

      {showImporter || !activeGame ? (
        <main className="cm-page-enter flex-1 flex items-center justify-center px-3 sm:px-6 py-8">
          <PgnImportCard
            onImport={handleImportPgn}
            onCancel={activeGame ? () => setShowImporter(false) : null}
            initialPgn={activeGame?.gameMeta?.pgn || ""}
          />
        </main>
      ) : (
        <AnalysisWorkspace
          key={activeGame.analysisId}
          analysisId={activeGame.analysisId}
          gameMeta={activeGame.gameMeta}
          moves={activeGame.moves}
          initialFen={activeGame.initialFen}
          onOpenImporter={() => setShowImporter(true)}
        />
      )}
    </div>
  );
}
