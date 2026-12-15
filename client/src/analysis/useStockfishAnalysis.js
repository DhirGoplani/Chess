import { useEffect, useRef, useState, useCallback } from "react";
import { Chess } from "chess.js";
import { StockfishClient } from "./stockfishWorker";
import { classifyMove, computeGameAccuracy, scoreToWhiteWinPct } from "./uciParser";

const START_FEN = new Chess().fen();

/**
 * Coordinates Stockfish WASM live position evaluation and full-game review
 * (accuracy %, blunder classification, and advantage timeline).
 */
export function useStockfishAnalysis({
  gameId,
  fen,
  prevFen = null,
  moves = [],
  initialFen = START_FEN,
}) {
  const clientRef = useRef(null);
  const reviewAbortRef = useRef(false);
  const cachedFensRef = useRef(new Set());

  const [engineEnabled, setEngineEnabled] = useState(true);
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState("");
  const [searching, setSearching] = useState(false);
  const [fenEvalCache, setFenEvalCache] = useState({});

  const [liveEval, setLiveEval] = useState({
    depth: 0,
    score: { type: "cp", value: 0 },
    lines: [],
    bestMove: null,
    bestSan: null,
  });

  const [reviewState, setReviewState] = useState(() => {
    if (!gameId) return { status: "idle", progress: 0, total: 0, data: null };
    try {
      const cached = sessionStorage.getItem(`cm_review_v4_${gameId}`);
      if (cached) {
        return { status: "done", progress: 0, total: 0, data: JSON.parse(cached) };
      }
    } catch {
      // ignore storage errors
    }
    return { status: "idle", progress: 0, total: 0, data: null };
  });

  // Boot Stockfish worker on mount, clean up on unmount
  useEffect(() => {
    const client = new StockfishClient();
    clientRef.current = client;

    client
      .init()
      .then(() => {
        setEngineReady(true);
      })
      .catch((err) => {
        setEngineError(err?.message || "Unable to initialize Stockfish engine.");
      });

    return () => {
      reviewAbortRef.current = true;
      client.terminate();
      clientRef.current = null;
    };
  }, []);

  // Run live evaluation whenever current FEN changes
  useEffect(() => {
    const client = clientRef.current;
    if (!client || !engineEnabled || !fen || reviewState.status === "running") {
      return;
    }

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setSearching(true);
    });

    client
      .analyzePosition({
        fen,
        depth: 15,
        multiPv: 3,
        onUpdate: (update) => {
          if (cancelled) return;
          setLiveEval({
            depth: update.depth,
            score: update.score || { type: "cp", value: 0 },
            lines: update.lines || [],
            bestMove: update.bestMove || null,
            bestSan: update.bestSan || null,
          });
        },
      })
      .then(async (finalRes) => {
        if (cancelled) return;
        if (finalRes) {
          cachedFensRef.current.add(fen);
          setLiveEval({
            depth: finalRes.depth,
            score: finalRes.score || { type: "cp", value: 0 },
            lines: finalRes.lines || [],
            bestMove: finalRes.bestMove || null,
            bestSan: finalRes.bestSan || null,
          });
          setFenEvalCache((prev) => ({
            ...prev,
            [fen]: {
              bestUci: finalRes.bestUci,
              bestMove: finalRes.bestMove,
              bestSan: finalRes.bestSan,
              score: finalRes.score || { type: "cp", value: 0 },
            },
          }));
        }

        if (!cancelled && prevFen && !cachedFensRef.current.has(prevFen)) {
          try {
            const prevRes = await client.analyzePosition({
              fen: prevFen,
              depth: 10,
              multiPv: 1,
            });
            if (!cancelled && prevRes) {
              cachedFensRef.current.add(prevFen);
              setFenEvalCache((prev) => ({
                ...prev,
                [prevFen]: {
                  bestUci: prevRes.bestUci,
                  bestMove: prevRes.bestMove,
                  bestSan: prevRes.bestSan,
                  score: prevRes.score || { type: "cp", value: 0 },
                },
              }));
            }
          } catch {
            // ignore background prev-ply lookup error
          }
        }

        if (!cancelled) setSearching(false);
      })
      .catch(() => {
        if (!cancelled) setSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fen, prevFen, engineEnabled, reviewState.status]);

  const toggleEngine = useCallback(() => {
    setEngineEnabled((prev) => {
      const next = !prev;
      if (!next) {
        clientRef.current?.stop();
        setSearching(false);
      }
      return next;
    });
  }, []);

  const cancelReview = useCallback(() => {
    reviewAbortRef.current = true;
    clientRef.current?.stop();
    setReviewState((prev) => ({
      status: prev.data ? "done" : "idle",
      progress: 0,
      total: 0,
      data: prev.data,
    }));
  }, []);

  const runFullGameReview = useCallback(async () => {
    const client = clientRef.current;
    if (!client || !moves || moves.length === 0) return;

    reviewAbortRef.current = false;
    const totalPositions = moves.length + 1;
    setReviewState({ status: "running", progress: 0, total: totalPositions, data: null });

    try {
      await client.init();
      const positions = [{ fen: initialFen || START_FEN, uci: null }, ...moves.map((m) => ({
        fen: m.fen,
        uci: `${m.from_square || ""}${m.to_square || ""}${m.promotion || ""}`,
      }))];

      const evalResults = [];
      for (let i = 0; i < positions.length; i++) {
        if (reviewAbortRef.current) return;
        const res = await client.analyzePosition({
          fen: positions[i].fen,
          depth: 10,
          multiPv: 2,
        });
        if (reviewAbortRef.current) return;

        const score = res?.score || { type: "cp", value: 0 };
        const secondScore = res?.lines?.[1]?.score || null;
        evalResults.push({
          score,
          secondScore,
          winPct: scoreToWhiteWinPct(score),
          bestUci: res?.bestUci || null,
          bestMove: res?.bestMove || null,
          bestSan: res?.bestSan || null,
        });

        setReviewState((prev) => ({
          ...prev,
          progress: i + 1,
          total: totalPositions,
        }));
      }

      const moveGrades = [];
      const counts = {
        white: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, sumAcc: 0, n: 0 },
        black: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, sumAcc: 0, n: 0 },
      };

      for (let i = 0; i < moves.length; i++) {
        const moverColor = i % 2 === 0 ? "w" : "b";
        const sideKey = moverColor === "w" ? "white" : "black";
        const prevEval = evalResults[i];
        const nextEval = evalResults[i + 1];
        const playedUci = positions[i + 1].uci;

        const grade = classifyMove({
          prevScore: prevEval.score,
          secondScore: prevEval.secondScore,
          nextScore: nextEval.score,
          moverColor,
          playedUci,
          bestUci: prevEval.bestUci,
          prevFen: positions[i].fen,
          nextFen: positions[i + 1].fen,
        });

        counts[sideKey][grade.tag] += 1;
        counts[sideKey].sumAcc += grade.accuracy;
        counts[sideKey].n += 1;

        moveGrades.push({
          ply: i,
          san: moves[i].san,
          moverColor,
          scoreAfter: nextEval.score,
          winPctAfter: nextEval.winPct,
          bestUci: prevEval.bestUci,
          bestMove: prevEval.bestMove,
          bestSan: prevEval.bestSan,
          ...grade,
        });
      }

      const evalCurve = evalResults.map((e, idx) => ({
        ply: idx - 1,
        winPct: e.winPct,
        score: e.score,
      }));

      const whiteAccuracy = computeGameAccuracy(moveGrades, evalCurve, "w");
      const blackAccuracy = computeGameAccuracy(moveGrades, evalCurve, "b");

      const reviewData = {
        whiteAccuracy,
        blackAccuracy,
        counts,
        moveGrades,
        evalCurve,
      };

      if (gameId) {
        try {
          sessionStorage.setItem(`cm_review_v4_${gameId}`, JSON.stringify(reviewData));
        } catch {
          // ignore storage quota errors
        }
      }

      setReviewState({
        status: "done",
        progress: totalPositions,
        total: totalPositions,
        data: reviewData,
      });
    } catch (err) {
      setEngineError(err?.message || "Game review failed.");
      setReviewState((prev) => ({ ...prev, status: "idle" }));
    }
  }, [gameId, moves, initialFen]);

  return {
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
  };
}
