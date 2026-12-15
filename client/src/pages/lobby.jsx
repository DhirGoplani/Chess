import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { connectSocket } from "../socket/socket";
import { IconZap, IconFlame, IconClock, IconAlert } from "../components/Icons";

const FORMAT_META = {
  bullet: {
    label: "Bullet",
    Icon: IconZap,
    color: "text-[#C5A46D]",
    badge: "bg-[#C5A46D]/16 border-[#C5A46D]/50 text-[#F3EBDD]",
    btn: "bg-[#C5A46D] hover:bg-[#D4B47C] text-[#241D17]",
    ring: "border-t-[#C5A46D]",
    times: [{ label: "1 min", ms: 60000 }],
  },
  blitz: {
    label: "Blitz",
    Icon: IconFlame,
    color: "text-[#A6B58A]",
    badge: "bg-[#84966A]/22 border-[#84966A]/55 text-[#F3EBDD]",
    btn: "bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17]",
    ring: "border-t-[#84966A]",
    times: [
      { label: "3 min", ms: 180000 },
      { label: "5 min", ms: 300000 },
    ],
  },
  rapid: {
    label: "Rapid",
    Icon: IconClock,
    color: "text-[#F3EBDD]",
    badge: "bg-[#F3EBDD]/14 border-[#F3EBDD]/40 text-[#F3EBDD]",
    btn: "bg-[#F3EBDD] hover:bg-white text-[#241D17]",
    ring: "border-t-[#F3EBDD]",
    times: [
      { label: "10 min", ms: 600000 },
      { label: "15 min", ms: 900000 },
      { label: "30 min", ms: 1800000 },
    ],
  },
};

export default function Lobby() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const initialFormat = localStorage.getItem("selectedFormat");
  const selectedFormat = FORMAT_META[initialFormat] ? initialFormat : "rapid";
  const meta = FORMAT_META[selectedFormat];
  const FormatIcon = meta.Icon;

  const initialMs = parseInt(localStorage.getItem("selectedTimeControl"), 10);
  const validInitialMs = meta.times.some((t) => t.ms === initialMs)
    ? initialMs
    : meta.times[0].ms;

  const [timeControl, setTimeControl] = useState(validInitialMs);
  const [searching, setSearching] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const searchingRef = useRef(false);

  useEffect(() => {
    searchingRef.current = searching;
  }, [searching]);

  useEffect(() => {
    const socket = connectSocket();
    if (!socket) {
      navigate("/");
      return;
    }

    const onWaiting = ({ message }) => setStatusMsg(message || "Searching for opponent…");
    const onGameStart = ({ gameId, color, format, timeControl: tc, opponent }) => {
      setSearching(false);
      localStorage.setItem(
        "gameInfo",
        JSON.stringify({ gameId, color, format, timeControl: tc, opponent })
      );
      navigate(`/game/${gameId}`);
    };
    const onError = ({ message }) => {
      setErrorMsg(message || "Matchmaking error");
      setSearching(false);
    };
    const onConnectError = (err) => {
      setErrorMsg("Connection failed: " + err.message);
      setSearching(false);
    };

    socket.on("waiting", onWaiting);
    socket.on("gameStart", onGameStart);
    socket.on("error", onError);
    socket.on("connect_error", onConnectError);

    return () => {
      if (searchingRef.current) {
        socket.emit("cancelSearch");
      }
      socket.off("waiting", onWaiting);
      socket.off("gameStart", onGameStart);
      socket.off("error", onError);
      socket.off("connect_error", onConnectError);
    };
  }, [navigate]);

  useEffect(() => {
    if (!searching) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [searching]);

  const handleFindGame = () => {
    const socket = connectSocket();
    if (!socket) return;
    setErrorMsg("");
    setElapsedSec(0);
    setSearching(true);
    setStatusMsg("Searching for a rated opponent…");
    localStorage.setItem("selectedTimeControl", String(timeControl));
    socket.emit("findMatch", { format: selectedFormat, timeControl });
  };

  const handleCancel = () => {
    const socket = connectSocket();
    socket?.emit("cancelSearch");
    setSearching(false);
    setElapsedSec(0);
    setStatusMsg("");
  };

  const ratingRange =
    elapsedSec >= 30 ? "Any rating" : `±${200 + Math.floor(elapsedSec / 5) * 50}`;

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      <Navbar user={user} />

      <main className="cm-page-enter flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl cm-glass-primary p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto mb-4 ${meta.badge}`}>
              <FormatIcon size={26} />
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#F3EBDD]">
              Find a Match
            </h1>
            <p className="text-xs text-[#B8AD9D] mt-1">
              Queued as <span className={`font-semibold ${meta.color}`}>{user.username || "Player"}</span>
            </p>
          </div>

          <div className="rounded-xl cm-glass-inset p-4 space-y-3 mb-5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#B8AD9D] font-medium">Format</span>
              <span className={`font-bold ${meta.color}`}>{meta.label}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#B8AD9D] font-medium">Your Rating</span>
              <span className={`font-mono-num font-bold text-sm ${meta.color}`}>
                {user[`${selectedFormat}_rating`] ?? 800}
              </span>
            </div>
            <div className="pt-2 border-t border-[#F3EBDD]/10">
              <div className="text-[#B8AD9D] font-medium mb-2">Time Control</div>
              <div className="flex gap-2">
                {meta.times.map((t) => (
                  <button
                    key={t.ms}
                    type="button"
                    disabled={searching}
                    onClick={() => setTimeControl(t.ms)}
                    className={`cm-btn flex-1 py-2 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                      timeControl === t.ms
                        ? meta.badge
                        : "bg-[#241D17]/60 border-[#F3EBDD]/12 text-[#B8AD9D] hover:text-[#F3EBDD]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl bg-[#C95B53]/15 border border-[#C95B53]/40 px-3.5 py-2.5 text-xs text-[#E8968F] mb-4"
            >
              <IconAlert size={15} className="text-[#C95B53] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!searching ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleFindGame}
                className={`cm-btn w-full py-3 rounded-xl font-bold text-sm cursor-pointer shadow-[0_6px_18px_rgba(0,0,0,0.24)] ${meta.btn}`}
              >
                Find Opponent →
              </button>
              <button
                type="button"
                onClick={() => navigate("/home")}
                className="cm-btn w-full py-2.5 rounded-xl cm-glass-inset text-[#F3EBDD] text-xs font-semibold hover:border-[#F3EBDD]/25 cursor-pointer"
              >
                ← Change Format
              </button>
            </div>
          ) : (
            <div className="text-center py-3 space-y-4">
              <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
                <div
                  className={`absolute inset-0 rounded-full border-2 border-[#F3EBDD]/15 ${meta.ring} animate-spin`}
                  style={{ animationDuration: "1s" }}
                />
                <span className={`text-xl ${meta.color}`}>♞</span>
              </div>

              <div>
                <p className="text-sm font-semibold text-[#F3EBDD]">{statusMsg}</p>
                <p className="text-xs text-[#B8AD9D] mt-1 font-mono-num">
                  Elapsed {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, "0")} · Range {ratingRange}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCancel}
                className="cm-btn w-full py-2.5 rounded-xl bg-[#C95B53]/15 border border-[#C95B53]/40 text-[#E8968F] text-xs font-semibold hover:bg-[#C95B53]/24 cursor-pointer"
              >
                Cancel Search
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
