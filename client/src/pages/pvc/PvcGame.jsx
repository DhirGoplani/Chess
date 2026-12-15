import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { Chess } from "chess.js";
import Board from "../../components/board";
import CapturedPieces from "../../components/CapturedPieces";
import ConfirmModal from "../../components/ConfirmModal";
import SettingsModal from "../../components/SettingsModal";
import LoadingScreen from "../../components/LoadingScreen";
import { getApiUrl } from "../../utils/apiUrl";
import { playSound, playMoveSound } from "../../utils/sound";
import { showToast } from "../../utils/toast";
import { computeMaterialAndCaptures } from "../../utils/captured";
import {
  IconFlip,
  IconFlag,
  IconZap,
  IconTrophy,
  IconCpu,
  IconSettings,
  IconArrowLeft,
} from "../../components/Icons";

const API = getApiUrl() + "/api";

function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function applyMove(chess, move) {
  try {
    return chess.move({ from: move.from, to: move.to, promotion: move.promotion ?? undefined });
  } catch {
    return null;
  }
}

function resultLabel(reason, winner) {
  if (reason === "resigned") {
    return { headline: "You Resigned", sub: "The engine takes the point.", type: "loss" };
  }
  if (winner === "draw") {
    const sub =
      {
        stalemate: "No legal moves remaining — stalemate.",
        repetition: "Threefold repetition — draw.",
        insufficient: "Insufficient material — draw.",
        "fifty-move": "Fifty-move rule — draw.",
      }[reason] ?? "The game ended in a draw.";
    return { headline: "Draw Game", sub, type: "draw" };
  }
  if (reason === "checkmate") {
    if (winner === "player") {
      return { headline: "Victory!", sub: "You checkmated the engine!", type: "win" };
    }
    return { headline: "Defeat", sub: "The engine checkmated your King.", type: "loss" };
  }
  return { headline: "Game Over", sub: reason || "Match ended", type: "draw" };
}

function buildLocalGameOver(chess, lastMovedBy) {
  if (chess.isCheckmate()) {
    return resultLabel("checkmate", lastMovedBy === "player" ? "player" : "engine");
  }
  if (chess.isStalemate()) return resultLabel("stalemate", "draw");
  if (chess.isThreefoldRepetition()) return resultLabel("repetition", "draw");
  if (chess.isInsufficientMaterial()) return resultLabel("insufficient", "draw");
  if (typeof chess.isDrawByFiftyMoves === "function" && chess.isDrawByFiftyMoves()) {
    return resultLabel("fifty-move", "draw");
  }
  return resultLabel("draw", "draw");
}

export default function PvcGame() {
  const { gameId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  const chessRef = useRef(new Chess());
  const moveListRef = useRef(null);
  const [, forceUpdate] = useState(0);
  const redraw = useCallback(() => forceUpdate((n) => n + 1), []);

  const [loading, setLoading] = useState(!state);
  const [playerColour, setPlayerColour] = useState(state?.playerColour ?? "white");
  const [difficulty, setDifficulty] = useState(state?.difficulty ?? "hard");
  const [flipped, setFlipped] = useState(false);
  const [engineThinking, setEngineThinking] = useState(false);
  const [lastMove, setLastMove] = useState(null);
  const [gameOver, setGameOver] = useState(null);
  const [error, setError] = useState(null);
  const [moveHistory, setMoveHistory] = useState([]);
  const [confirmResignOpen, setConfirmResignOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    if (state) {
      setPlayerColour(state.playerColour);
      setDifficulty(state.difficulty || "hard");
      if (state.engineFirstMove) {
        const chess = chessRef.current;
        const mv = applyMove(chess, state.engineFirstMove);
        setLastMove({ from: state.engineFirstMove.from, to: state.engineFirstMove.to });
        if (mv) setMoveHistory([mv.san]);
        redraw();
      }
      setLoading(false);
      return;
    }

    // Restore on page refresh
    fetch(`${API}/pvc/${gameId}`, {
      headers: authHeaders(),
      credentials: "include",
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        const chess = chessRef.current;
        chess.reset();
        const sans = [];
        let last = null;
        for (const m of data.moves || []) {
          const mv = applyMove(chess, m);
          if (mv) {
            sans.push(mv.san);
            last = { from: m.from, to: m.to };
          }
        }
        setPlayerColour(data.playerColour);
        setDifficulty(data.difficulty);
        setMoveHistory(sans);
        setLastMove(last);
        if (data.status !== "active") {
          setGameOver(buildLocalGameOver(chess, "engine"));
        }
        redraw();
      })
      .catch(() => {
        showToast("Computer match expired. Start a new match.", "info");
        navigate("/pvc");
      })
      .finally(() => setLoading(false));
  }, [gameId, state, navigate, redraw]);

  useEffect(() => {
    if (moveListRef.current) {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight;
    }
  }, [moveHistory]);

  function playCheckmateOutcome(chess) {
    const matedColour = chess.turn() === "w" ? "white" : "black";
    playSound(matedColour === playerColour ? "loss" : "win");
  }

  async function handleMove(from, to, promotion) {
    const chess = chessRef.current;
    const move = applyMove(chess, { from, to, promotion });
    if (!move) return;

    const prevLastMove = lastMove;
    setLastMove({ from, to });
    setMoveHistory((h) => [...h, move.san]);
    const isCheckmate = chess.isCheckmate();
    playMoveSound({ isCheckmate, isCheck: chess.isCheck(), isCapture: !!move.captured });
    if (isCheckmate) playCheckmateOutcome(chess);
    redraw();

    if (chess.isGameOver()) {
      setGameOver(buildLocalGameOver(chess, "player"));
      // Still inform backend so it cleans up cleanly
      fetch(`${API}/pvc/move`, {
        method: "POST",
        headers: authHeaders(),
        credentials: "include",
        body: JSON.stringify({ gameId, from, to, promotion: promotion ?? null }),
      }).catch(() => {});
      return;
    }

    setEngineThinking(true);
    setError(null);
    try {
      const res = await fetch(`${API}/pvc/move`, {
        method: "POST",
        headers: authHeaders(),
        credentials: "include",
        body: JSON.stringify({ gameId, from, to, promotion: promotion ?? null }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Rollback optimistic move on failure
        chess.undo();
        setMoveHistory((h) => h.slice(0, -1));
        setLastMove(prevLastMove);
        redraw();
        setError(data.error ?? "Engine error");
        return;
      }

      if (data.engineMove) {
        const mv = applyMove(chess, data.engineMove);
        setLastMove({ from: data.engineMove.from, to: data.engineMove.to });
        if (mv) {
          setMoveHistory((h) => [...h, mv.san]);
          const engineCheckmate = chess.isCheckmate();
          playMoveSound({
            isCheckmate: engineCheckmate,
            isCheck: chess.isCheck(),
            isCapture: !!mv.captured,
          });
          if (engineCheckmate) playCheckmateOutcome(chess);
        }
        redraw();
      }
      if (data.gameOver) {
        setGameOver(resultLabel(data.reason, data.winner));
      }
    } catch (err) {
      chess.undo();
      setMoveHistory((h) => h.slice(0, -1));
      setLastMove(prevLastMove);
      redraw();
      setError("Network error — " + err.message);
    } finally {
      setEngineThinking(false);
    }
  }

  async function handleResignConfirm() {
    setConfirmResignOpen(false);
    try {
      await fetch(`${API}/pvc/resign`, {
        method: "POST",
        headers: authHeaders(),
        credentials: "include",
        body: JSON.stringify({ gameId }),
      });
    } catch {
      // ignore
    }
    setGameOver(resultLabel("resigned", "engine"));
    showToast("You resigned the game.", "info");
  }

  if (loading) {
    return <LoadingScreen message="Loading computer match..." />;
  }

  const chess = chessRef.current;
  const isPlayerTurn =
    !gameOver &&
    !engineThinking &&
    ((chess.turn() === "w" && playerColour === "white") ||
      (chess.turn() === "b" && playerColour === "black"));

  const opponentColour = playerColour === "white" ? "black" : "white";
  const viewOrientation = flipped ? opponentColour : playerColour;
  const topColour = viewOrientation === "white" ? "black" : "white";
  const bottomColour = viewOrientation;

  const material = computeMaterialAndCaptures(chess);
  const capsFor = (c) =>
    c === "white"
      ? { pieces: material.capturedByWhite, adv: material.whiteAdvantage, capturedColor: "black" }
      : { pieces: material.capturedByBlack, adv: material.blackAdvantage, capturedColor: "white" };

  const statusText = gameOver
    ? gameOver.headline
    : chess.isCheck()
    ? "Check!"
    : isPlayerTurn
    ? "Your turn"
    : "Engine thinking…";

  const pairedMoves = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    pairedMoves.push([moveHistory[i], moveHistory[i + 1] ?? ""]);
  }

  const renderBar = (colour) => {
    const isAi = colour === opponentColour;
    const caps = capsFor(colour);
    const active =
      !gameOver &&
      ((colour === "white" && chess.turn() === "w") ||
        (colour === "black" && chess.turn() === "b"));

    return (
      <div
        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl ${
          active ? "cm-glass-player-active" : "cm-glass-player"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold border shrink-0 ${
              isAi
                ? "cm-glass-inset border-[#C5A46D]/45 text-[#C5A46D]"
                : colour === "white"
                ? "bg-[#F3EBDD] text-[#241D17] border-[#C5A46D]/65"
                : "bg-[#241D17]/90 text-[#F3EBDD] border-[#F3EBDD]/20"
            }`}
          >
            {isAi ? <IconCpu size={16} /> : colour === "white" ? "♔" : "♚"}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-heading text-sm font-bold text-[#F3EBDD] truncate">
                {isAi
                  ? `ChessMate AI (${difficulty === "hard" ? "Hard" : "Easy"})`
                  : "You"}
              </span>
              <span className="font-mono-num text-[11px] text-[#C5A46D]">
                {isAi ? (difficulty === "hard" ? "1800" : "1100") : colour}
              </span>
            </div>
            <CapturedPieces
              pieces={caps.pieces}
              capturedColor={caps.capturedColor}
              advantage={caps.adv}
            />
          </div>
        </div>

        {isAi && engineThinking && (
          <span className="px-2.5 py-1 rounded-full bg-[#C5A46D]/16 border border-[#C5A46D]/45 text-[#C5A46D] text-[11px] font-semibold animate-pulse shrink-0">
            Thinking…
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      <header className="h-14 cm-glass-nav px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate("/home")}
          className="cm-btn px-3 py-1.5 rounded-lg cm-glass-inset text-xs font-semibold text-[#F3EBDD] hover:border-[#F3EBDD]/25 flex items-center gap-1.5 cursor-pointer"
        >
          <IconArrowLeft size={14} /> Home
        </button>

        <div className="flex items-center gap-2 text-xs">
          <span
            className={`px-2.5 py-1 rounded-md border font-bold ${
              chess.isCheck()
                ? "bg-[#C95B53]/18 border-[#C95B53]/45 text-[#E8968F]"
                : isPlayerTurn
                ? "bg-[#5C6D47]/50 border-[#84966A]/65 text-[#F3EBDD]"
                : "cm-glass-inset text-[#B8AD9D]"
            }`}
          >
            {statusText}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            title="Flip board"
            aria-label="Flip board"
            className="cm-btn w-9 h-9 rounded-lg cm-glass-inset text-[#B8AD9D] hover:text-[#F3EBDD] hover:border-[#F3EBDD]/25 flex items-center justify-center cursor-pointer"
          >
            <IconFlip size={15} />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Sound settings"
            aria-label="Sound settings"
            className="cm-btn w-9 h-9 rounded-lg cm-glass-inset text-[#B8AD9D] hover:text-[#F3EBDD] hover:border-[#F3EBDD]/25 flex items-center justify-center cursor-pointer"
          >
            <IconSettings size={15} />
          </button>
        </div>
      </header>

      <main className="cm-page-enter flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-5 flex flex-col md:flex-row items-center md:items-start justify-center gap-5">
        {/* Board Column */}
        <div className="w-full max-w-[490px] lg:max-w-[520px] flex flex-col gap-2">
          {renderBar(topColour)}

          <Board
            chess={chess}
            playerColour={playerColour}
            orientation={viewOrientation}
            onMove={handleMove}
            lastMove={lastMove}
            engineThinking={engineThinking || !isPlayerTurn}
            readOnly={!!gameOver}
            size={520}
          />

          {renderBar(bottomColour)}

          {error && (
            <div className="rounded-xl bg-[#C95B53]/15 border border-[#C95B53]/40 px-3.5 py-2 text-xs text-[#E8968F]">
              {error}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="layout-isolated w-full max-w-[490px] md:w-64 lg:w-72 shrink-0 flex flex-col gap-3">
          {gameOver && (
            <div className="rounded-2xl cm-glass-primary p-5 text-center space-y-3 animate-[fadeUp_0.25s_cubic-bezier(0.22,1,0.36,1)_both]">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto border ${
                  gameOver.type === "win"
                    ? "bg-[#84966A]/20 border-[#84966A]/50 text-[#A6B58A]"
                    : gameOver.type === "draw"
                    ? "bg-[#C5A46D]/18 border-[#C5A46D]/45 text-[#C5A46D]"
                    : "bg-[#C95B53]/16 border-[#C95B53]/45 text-[#E8968F]"
                }`}
              >
                <IconTrophy size={22} />
              </div>

              <div>
                <h2
                  className={`font-editorial text-2xl font-bold ${
                    gameOver.type === "win"
                      ? "text-[#A6B58A]"
                      : gameOver.type === "draw"
                      ? "text-[#C5A46D]"
                      : "text-[#E8968F]"
                  }`}
                >
                  {gameOver.headline}
                </h2>
                <p className="text-xs text-[#B8AD9D] mt-0.5">{gameOver.sub}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate("/pvc")}
                  className="cm-btn py-2.5 px-3 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <IconZap size={14} /> Play Again
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/home")}
                  className="cm-btn py-2.5 px-3 rounded-xl cm-glass-inset hover:border-[#F3EBDD]/25 text-[#F3EBDD] font-semibold text-xs cursor-pointer"
                >
                  Home
                </button>
              </div>
            </div>
          )}

          {/* Move History */}
          <div className="rounded-2xl cm-glass-primary p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#B8AD9D]">
                Moves
              </span>
              <span className="font-mono-num text-xs font-semibold text-[#B8AD9D]">
                {moveHistory.length} ply
              </span>
            </div>

            <div
              ref={moveListRef}
              className="max-h-60 lg:max-h-80 overflow-y-auto space-y-1 pr-1"
            >
              {pairedMoves.length === 0 ? (
                <p className="text-xs text-[#B8AD9D] text-center py-8 italic">
                  Make your move on the board
                </p>
              ) : (
                pairedMoves.map(([w, b], i) => (
                  <div
                    key={i}
                    className={`grid grid-cols-[28px_1fr_1fr] gap-2 px-2.5 py-1.5 rounded-lg text-xs font-mono-num ${
                      i % 2 === 0 ? "bg-[#241D17]/45" : ""
                    }`}
                  >
                    <span className="text-[#B8AD9D] font-semibold">{i + 1}.</span>
                    <span className="text-[#F3EBDD] font-semibold">{w}</span>
                    <span className="text-[#F3EBDD]/85">{b}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {!gameOver && (
            <button
              type="button"
              onClick={() => setConfirmResignOpen(true)}
              className="cm-btn w-full py-2.5 px-4 rounded-xl bg-[#C95B53]/14 border border-[#C95B53]/38 hover:bg-[#C95B53]/22 text-[#E8968F] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <IconFlag size={15} /> Resign Match
            </button>
          )}
        </aside>
      </main>

      <ConfirmModal
        isOpen={confirmResignOpen}
        title="Resign vs Computer?"
        message="Are you sure you want to resign this match?"
        confirmText="Resign"
        cancelText="Keep Playing"
        isDanger={true}
        onConfirm={handleResignConfirm}
        onCancel={() => setConfirmResignOpen(false)}
      />

      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
