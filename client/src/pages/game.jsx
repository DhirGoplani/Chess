import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Chess } from "chess.js";
import Board from "../components/board";
import CapturedPieces from "../components/CapturedPieces";
import ConfirmModal from "../components/ConfirmModal";
import SettingsModal from "../components/SettingsModal";
import { connectSocket } from "../socket/socket";
import { getApiUrl } from "../utils/apiUrl";
import { playSound, playMoveSound } from "../utils/sound";
import { showToast } from "../utils/toast";
import { computeMaterialAndCaptures } from "../utils/captured";
import {
  IconFlip,
  IconDraw,
  IconFlag,
  IconSettings,
  IconTrophy,
  IconSwords,
  IconHistory,
  IconArrowLeft,
} from "../components/Icons";

const formatTime = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

const REASON_LABELS = {
  checkmate: "By checkmate",
  resign: "By resignation",
  disconnect: "Opponent disconnected",
  draw: "By agreement",
  draw_agreement: "By agreement",
  stalemate: "By stalemate",
  repetition: "Threefold repetition",
  insufficient: "Insufficient material",
  "fifty-move": "Fifty-move rule",
  timeout: "On time",
};

export default function Game() {
  const { gameId } = useParams();
  const navigate = useNavigate();

  const [chess] = useState(() => new Chess());
  const [, forceUpdate] = useState(0);

  const initialGameInfo = useMemo(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("gameInfo") || "{}");
      return parsed.gameId === gameId ? parsed : {};
    } catch {
      return {};
    }
  }, [gameId]);

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const [format, setFormat] = useState(initialGameInfo.format || "rapid");
  const [timeControl, setTimeControl] = useState(initialGameInfo.timeControl || 600000);
  const [playerColour, setPlayerColour] = useState(initialGameInfo.color || "white");
  const [flipped, setFlipped] = useState(false);
  const [timers, setTimers] = useState({
    white: initialGameInfo.timeControl || 600000,
    black: initialGameInfo.timeControl || 600000,
  });
  const [lastMove, setLastMove] = useState(null);
  const [gameStatus, setGameStatus] = useState("playing");
  const [result, setResult] = useState(null);
  const [moveHistory, setMoveHistory] = useState([]);
  const [opponent, setOpponent] = useState(initialGameInfo.opponent || {});
  const [me, setMe] = useState({ username: user.username, rating: user[`${initialGameInfo.format || "rapid"}_rating`] ?? 800 });
  const [drawOffer, setDrawOffer] = useState(null); // null | "sent" | "received"
  const [rematchState, setRematchState] = useState(null); // null | "sent" | "received" | "declined"
  const [opponentDisconnected, setOpponentDisconnected] = useState(null); // null | seconds
  const [confirmResignOpen, setConfirmResignOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const moveListRef = useRef(null);
  const preGameRatingRef = useRef(null);
  const playerColourRef = useRef(playerColour);
  const formatRef = useRef(format);
  const userRef = useRef(user);

  useEffect(() => {
    playerColourRef.current = playerColour;
  }, [playerColour]);

  useEffect(() => {
    formatRef.current = format;
  }, [format]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/");
      return;
    }

    fetch(`${getApiUrl()}/api/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        const fmt = formatRef.current;
        const freshRating = data[`${fmt}_rating`] ?? 800;
        const stored = JSON.parse(localStorage.getItem("user") || "{}");
        stored[`${fmt}_rating`] = freshRating;
        localStorage.setItem("user", JSON.stringify(stored));
        preGameRatingRef.current = freshRating;
        setMe({ username: data.username, rating: freshRating });
      })
      .catch(() => {
        const fmt = formatRef.current;
        const fallback = userRef.current[`${fmt}_rating`] ?? 800;
        preGameRatingRef.current = fallback;
        setMe({ username: userRef.current.username, rating: fallback });
      });

    const socket = connectSocket();
    if (!socket) return;

    const requestJoin = () => {
      socket.emit("joinGame", { gameId });
    };

    if (socket.connected) requestJoin();

    const onGameState = (state) => {
      if (state.gameId !== gameId) return;
      if (state.board) chess.load(state.board);
      setPlayerColour(state.color);
      playerColourRef.current = state.color;
      setFormat(state.format || "rapid");
      setTimeControl(state.timeControl || 600000);
      setOpponent(state.opponent || {});
      if (state.me) {
        setMe(state.me);
        if (preGameRatingRef.current == null) preGameRatingRef.current = state.me.rating;
      }
      if (state.timers) setTimers(state.timers);
      if (state.moveHistory) setMoveHistory(state.moveHistory);
      if (state.lastMove) setLastMove(state.lastMove);

      if (state.status === "over") {
        setGameStatus("over");
        setResult({ winner: state.winner, reason: state.result });
      } else {
        setGameStatus("playing");
        if (state.drawOffer) {
          setDrawOffer(state.drawOffer === state.color ? "sent" : "received");
        }
        setOpponentDisconnected(state.opponentDisconnected ? 15 : null);
      }
      forceUpdate((n) => n + 1);
    };

    const onGameNotFound = () => {
      showToast("Game session not found or already closed.", "error");
      navigate("/home");
    };

    const onTimerUpdate = ({ white, black }) => {
      setTimers({ white, black });
    };

    const onMoveMade = ({ from, to, board, moveHistory: mh }) => {
      chess.load(board);
      setLastMove({ from, to });
      setMoveHistory(mh || []);
      setDrawOffer(null);
      const lastSan = mh?.[mh.length - 1] || "";
      playMoveSound({
        isCheckmate: chess.isCheckmate(),
        isCheck: chess.isCheck(),
        isCapture: lastSan.includes("x"),
      });
      forceUpdate((n) => n + 1);
    };

    const onGameOver = ({ status, winner }) => {
      setGameStatus("over");
      setResult((prev) => ({ ...(prev || {}), winner, reason: status }));
      setDrawOffer(null);
      setOpponentDisconnected(null);
      if (winner === playerColourRef.current) {
        playSound("win");
      } else if (winner !== "draw") {
        playSound("loss");
      }
    };

    const onDrawOffered = () => setDrawOffer("received");
    const onDrawOfferSent = () => setDrawOffer("sent");
    const onDrawOfferRejected = ({ message }) => {
      setDrawOffer(null);
      if (message) showToast(message, "info");
    };
    const onDrawDeclined = () => {
      setDrawOffer((prev) => {
        if (prev === "sent") playSound("drawDeclined");
        return null;
      });
    };

    const onOpponentDisconnected = ({ graceSeconds }) => {
      setOpponentDisconnected(graceSeconds || 15);
    };
    const onOpponentReconnected = () => {
      setOpponentDisconnected((prev) => {
        if (prev !== null) showToast("Opponent reconnected", "success");
        return null;
      });
    };
    const onOpponentLeft = () => {
      setOpponentDisconnected(null);
      setGameStatus("over");
      setResult((prev) => ({ ...(prev || {}), winner: playerColourRef.current, reason: "disconnect" }));
      playSound("win");
    };

    const onRatingUpdate = ({ newRating, format: fmt }) => {
      setMe((prev) => {
        const stored = JSON.parse(localStorage.getItem("user") || "{}");
        stored[`${fmt}_rating`] = newRating;
        localStorage.setItem("user", JSON.stringify(stored));
        return { ...prev, rating: newRating };
      });
      setResult((prev) =>
        prev ? { ...prev, newRating, oldRating: preGameRatingRef.current } : prev
      );
    };

    const onRematchOffered = () => setRematchState("received");
    const onRematchSent = () => setRematchState("sent");
    const onRematchDeclined = () => {
      setRematchState("declined");
      showToast("Opponent declined the rematch.", "info");
    };
    const onRematchFailed = ({ message }) => {
      setRematchState(null);
      showToast(message || "Rematch unavailable.", "error");
    };

    const onError = ({ message }) => {
      if (message) showToast(message, "error");
    };

    socket.on("connect", requestJoin);
    socket.on("gameState", onGameState);
    socket.on("gameNotFound", onGameNotFound);
    socket.on("timerUpdate", onTimerUpdate);
    socket.on("moveMade", onMoveMade);
    socket.on("gameOver", onGameOver);
    socket.on("drawOffered", onDrawOffered);
    socket.on("drawOfferSent", onDrawOfferSent);
    socket.on("drawOfferRejected", onDrawOfferRejected);
    socket.on("drawDeclined", onDrawDeclined);
    socket.on("opponentDisconnected", onOpponentDisconnected);
    socket.on("opponentReconnected", onOpponentReconnected);
    socket.on("opponentLeft", onOpponentLeft);
    socket.on("ratingUpdate", onRatingUpdate);
    socket.on("rematchOffered", onRematchOffered);
    socket.on("rematchSent", onRematchSent);
    socket.on("rematchDeclined", onRematchDeclined);
    socket.on("rematchFailed", onRematchFailed);
    socket.on("error", onError);

    return () => {
      socket.off("connect", requestJoin);
      socket.off("gameState", onGameState);
      socket.off("gameNotFound", onGameNotFound);
      socket.off("timerUpdate", onTimerUpdate);
      socket.off("moveMade", onMoveMade);
      socket.off("gameOver", onGameOver);
      socket.off("drawOffered", onDrawOffered);
      socket.off("drawOfferSent", onDrawOfferSent);
      socket.off("drawOfferRejected", onDrawOfferRejected);
      socket.off("drawDeclined", onDrawDeclined);
      socket.off("opponentDisconnected", onOpponentDisconnected);
      socket.off("opponentReconnected", onOpponentReconnected);
      socket.off("opponentLeft", onOpponentLeft);
      socket.off("ratingUpdate", onRatingUpdate);
      socket.off("rematchOffered", onRematchOffered);
      socket.off("rematchSent", onRematchSent);
      socket.off("rematchDeclined", onRematchDeclined);
      socket.off("rematchFailed", onRematchFailed);
      socket.off("error", onError);
    };
  }, [gameId, chess, navigate]);

  useEffect(() => {
    if (moveListRef.current) {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight;
    }
  }, [moveHistory]);

  const handleMove = (from, to, promotion) => {
    connectSocket()?.emit("makeMove", { gameId, from, to, promotion });
  };

  const handleResignConfirm = () => {
    setConfirmResignOpen(false);
    connectSocket()?.emit("resign", { gameId });
    setGameStatus("over");
    setResult({
      winner: playerColour === "white" ? "black" : "white",
      reason: "resign",
    });
  };

  const handleOfferDraw = () => connectSocket()?.emit("offerDraw", { gameId });
  const handleAcceptDraw = () => connectSocket()?.emit("respondDraw", { gameId, accept: true });
  const handleDeclineDraw = () => {
    connectSocket()?.emit("respondDraw", { gameId, accept: false });
    setDrawOffer(null);
  };

  const handleOfferRematch = () => connectSocket()?.emit("offerRematch", { gameId });
  const handleRespondRematch = (accept) => {
    connectSocket()?.emit("respondRematch", { gameId, accept });
    if (!accept) setRematchState(null);
  };

  const pairedMoves = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    pairedMoves.push([moveHistory[i], moveHistory[i + 1] ?? ""]);
  }

  const opponentColour = playerColour === "white" ? "black" : "white";
  const viewOrientation = flipped ? opponentColour : playerColour;
  const topColour = viewOrientation === "white" ? "black" : "white";
  const bottomColour = viewOrientation;

  const topPlayer =
    topColour === playerColour
      ? { username: me.username || user.username || "You", rating: me.rating ?? 800, isMe: true }
      : { username: opponent.username || "Opponent", rating: opponent.rating ?? 800, isMe: false };

  const bottomPlayer =
    bottomColour === playerColour
      ? { username: me.username || user.username || "You", rating: me.rating ?? 800, isMe: true }
      : { username: opponent.username || "Opponent", rating: opponent.rating ?? 800, isMe: false };

  const currentTurnColour = chess.turn() === "w" ? "white" : "black";
  const topActive = gameStatus === "playing" && currentTurnColour === topColour;
  const bottomActive = gameStatus === "playing" && currentTurnColour === bottomColour;

  const material = computeMaterialAndCaptures(chess);
  const capturesFor = (colour) =>
    colour === "white"
      ? { pieces: material.capturedByWhite, adv: material.whiteAdvantage, capturedColor: "black" }
      : { pieces: material.capturedByBlack, adv: material.blackAdvantage, capturedColor: "white" };

  const topCaps = capturesFor(topColour);
  const bottomCaps = capturesFor(bottomColour);

  const ratingDelta =
    result?.newRating != null && result?.oldRating != null
      ? result.newRating - result.oldRating
      : null;

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      {/* Compact Match Top Bar */}
      <header className="h-14 cm-glass-nav px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate("/home")}
          className="cm-btn px-3 py-1.5 rounded-lg cm-glass-inset text-xs font-semibold text-[#F3EBDD] hover:border-[#F3EBDD]/25 flex items-center gap-1.5 cursor-pointer"
        >
          <IconArrowLeft size={14} /> Home
        </button>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-md cm-glass-inset border-[#C5A46D]/45 text-[#C5A46D] font-bold capitalize">
            {format}
          </span>
          <span className="font-mono-num text-[#B8AD9D] font-semibold">
            {Math.round(timeControl / 60000)} min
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

      {/* Main Arena */}
      <main className="cm-page-enter flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-5 flex flex-col md:flex-row items-center md:items-start justify-center gap-5">
        {/* Left: Board Column */}
        <div className="w-full max-w-[490px] lg:max-w-[520px] flex flex-col gap-2">
          {opponentDisconnected !== null && gameStatus === "playing" && (
            <div className="px-3.5 py-2 rounded-xl cm-glass-card border-[#C5A46D]/45 text-[#F3EBDD] text-xs font-medium text-center">
              Opponent disconnected — waiting up to {opponentDisconnected}s for reconnection…
            </div>
          )}

          {/* Top Player Bar */}
          <PlayerBar
            player={topPlayer}
            colour={topColour}
            timeMs={timers[topColour]}
            active={topActive}
            captures={topCaps}
          />

          {/* Chessboard */}
          <Board
            chess={chess}
            playerColour={playerColour}
            orientation={viewOrientation}
            onMove={handleMove}
            lastMove={lastMove}
            readOnly={gameStatus !== "playing"}
            size={520}
          />

          {/* Bottom Player Bar */}
          <PlayerBar
            player={bottomPlayer}
            colour={bottomColour}
            timeMs={timers[bottomColour]}
            active={bottomActive}
            captures={bottomCaps}
          />
        </div>

        {/* Right: Sidebar */}
        <aside className="layout-isolated w-full max-w-[490px] md:w-64 lg:w-72 shrink-0 flex flex-col gap-3">
          {/* Status / Result Card */}
          {result && (
            <div className="rounded-2xl cm-glass-primary p-5 text-center space-y-3 animate-[fadeUp_0.25s_cubic-bezier(0.22,1,0.36,1)_both]">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto border ${
                  result.winner === playerColour
                    ? "bg-[#84966A]/20 border-[#84966A]/50 text-[#A6B58A]"
                    : result.winner === "draw"
                    ? "bg-[#C5A46D]/18 border-[#C5A46D]/45 text-[#C5A46D]"
                    : "bg-[#C95B53]/16 border-[#C95B53]/45 text-[#E8968F]"
                }`}
              >
                <IconTrophy size={22} />
              </div>

              <div>
                <h2
                  className={`font-editorial text-2xl font-bold ${
                    result.winner === playerColour
                      ? "text-[#A6B58A]"
                      : result.winner === "draw"
                      ? "text-[#C5A46D]"
                      : "text-[#E8968F]"
                  }`}
                >
                  {result.winner === "draw"
                    ? "Draw Game"
                    : result.winner === playerColour
                    ? "Victory!"
                    : "Defeat"}
                </h2>
                <p className="text-xs text-[#B8AD9D] mt-0.5">
                  {REASON_LABELS[result.reason] || "Game completed"}
                </p>
              </div>

              {result.newRating != null && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full cm-glass-inset text-xs">
                  <span className="text-[#B8AD9D]">Rating</span>
                  <span className="font-mono-num font-bold text-[#F3EBDD]">{result.newRating}</span>
                  {ratingDelta !== null && (
                    <span
                      className={`font-mono-num font-bold ${
                        ratingDelta >= 0 ? "text-[#A6B58A]" : "text-[#E8968F]"
                      }`}
                    >
                      {ratingDelta >= 0 ? `+${ratingDelta}` : ratingDelta}
                    </span>
                  )}
                </div>
              )}

              {/* Rematch Offer Received */}
              {rematchState === "received" && (
                <div className="p-3 rounded-xl bg-[#84966A]/15 border border-[#84966A]/45 space-y-2">
                  <p className="text-xs font-semibold text-[#F3EBDD]">Opponent wants a rematch!</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleRespondRematch(true)}
                      className="cm-btn flex-1 py-2 rounded-lg bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondRematch(false)}
                      className="cm-btn flex-1 py-2 rounded-lg cm-glass-inset text-[#F3EBDD] font-semibold text-xs cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                {rematchState !== "received" && (
                  <button
                    type="button"
                    disabled={rematchState === "sent" || rematchState === "declined"}
                    onClick={handleOfferRematch}
                    className="cm-btn py-2.5 px-3 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <IconSwords size={14} />
                    {rematchState === "sent"
                      ? "Sent…"
                      : rematchState === "declined"
                      ? "Declined"
                      : "Rematch"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate(`/analysis/${gameId}`)}
                  className="cm-btn py-2.5 px-3 rounded-xl cm-glass-inset hover:border-[#F3EBDD]/25 text-[#F3EBDD] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <IconHistory size={14} /> Analysis
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigate("/home")}
                className="w-full py-2 rounded-xl text-xs font-semibold text-[#B8AD9D] hover:text-[#F3EBDD] transition-colors cursor-pointer"
              >
                ← Back to Home
              </button>
            </div>
          )}

          {/* Move History Card */}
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
                  Waiting for White's first move…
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

          {/* Incoming Draw Offer */}
          {gameStatus === "playing" && drawOffer === "received" && (
            <div className="rounded-2xl cm-glass-card border-[#C5A46D]/45 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#F3EBDD] text-center">
                Opponent offers a draw
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleAcceptDraw}
                  className="cm-btn flex-1 py-2 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs cursor-pointer"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={handleDeclineDraw}
                  className="cm-btn flex-1 py-2 rounded-xl bg-[#C95B53]/16 border border-[#C95B53]/40 text-[#E8968F] font-semibold text-xs cursor-pointer"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {gameStatus === "playing" && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleOfferDraw}
                disabled={drawOffer === "sent" || drawOffer === "received"}
                className="cm-btn py-2.5 px-3 rounded-xl cm-glass-card hover:border-[#F3EBDD]/25 text-[#F3EBDD] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <IconDraw size={15} />
                <span>{drawOffer === "sent" ? "Draw Sent…" : "Offer Draw"}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmResignOpen(true)}
                className="cm-btn py-2.5 px-3 rounded-xl bg-[#C95B53]/14 border border-[#C95B53]/38 hover:bg-[#C95B53]/22 text-[#E8968F] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <IconFlag size={15} />
                <span>Resign</span>
              </button>
            </div>
          )}
        </aside>
      </main>

      <ConfirmModal
        isOpen={confirmResignOpen}
        title="Resign Match?"
        message="Are you sure you want to resign? This will count as a loss and update your ELO rating."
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

function PlayerBar({ player, colour, timeMs, active, captures }) {
  const isLowTime = active && timeMs > 0 && timeMs < 15000;

  return (
    <div
      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl ${
        active ? "cm-glass-player-active" : "cm-glass-player"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold border shrink-0 ${
            colour === "white"
              ? "bg-[#F3EBDD] text-[#241D17] border-[#C5A46D]/65"
              : "bg-[#241D17]/90 text-[#F3EBDD] border-[#F3EBDD]/20"
          }`}
        >
          {colour === "white" ? "♔" : "♚"}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-heading text-sm font-bold text-[#F3EBDD] truncate">{player.username}</span>
            <span className="font-mono-num text-[11px] text-[#C5A46D]">({player.rating})</span>
          </div>
          <CapturedPieces
            pieces={captures.pieces}
            capturedColor={captures.capturedColor}
            advantage={captures.adv}
          />
        </div>
      </div>

      <div
        className={`font-mono-num text-xl sm:text-2xl font-bold px-4 py-1.5 rounded-lg border shrink-0 min-w-[88px] text-center tracking-tight ${
          isLowTime
            ? "bg-[#C95B53] border-[#E8968F]/50 text-[#F3EBDD] animate-pulse"
            : active
            ? "bg-[#5C6D47] border-[#84966A] text-[#F3EBDD]"
            : "cm-glass-inset text-[#B8AD9D]"
        }`}
      >
        {formatTime(timeMs)}
      </div>
    </div>
  );
}
