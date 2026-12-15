import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar";
import { getApiUrl } from "../../utils/apiUrl";
import { IconCpu, IconZap, IconAlert } from "../../components/Icons";

const API = getApiUrl() + "/api";

export default function PvcLobby() {
  const navigate = useNavigate();
  const [colour, setColour] = useState("white"); // "white" | "black" | "random"
  const [difficulty, setDifficulty] = useState("hard");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function startGame() {
    setLoading(true);
    setError(null);

    const chosenColour =
      colour === "random" ? (Math.random() > 0.5 ? "white" : "black") : colour;

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API}/pvc/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: "include",
        body: JSON.stringify({
          playerColour: chosenColour,
          difficulty,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? body.message ?? `Server error ${res.status}`);
      }

      const data = await res.json();
      navigate(`/pvc/game/${data.gameId}`, {
        state: {
          playerColour: data.playerColour,
          engineColour: data.engineColour,
          difficulty: data.difficulty || difficulty,
          engineFirstMove: data.engineFirstMove ?? null,
        },
      });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      <Navbar />

      <main className="cm-page-enter flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl cm-glass-primary p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="w-14 h-14 rounded-2xl cm-glass-inset border-[#C5A46D]/45 text-[#C5A46D] flex items-center justify-center mx-auto mb-4">
              <IconCpu size={26} />
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#F3EBDD]">
              Play vs Computer
            </h1>
            <p className="text-xs text-[#B8AD9D] mt-1">
              Challenge the custom C++ bitboard chess engine
            </p>
          </div>

          <div className="space-y-5">
            {/* Difficulty */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#B8AD9D] mb-2">
                Engine Strength
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDifficulty("easy")}
                  className={`cm-btn p-3.5 rounded-xl border text-left cursor-pointer ${
                    difficulty === "easy"
                      ? "bg-[#84966A]/20 border-[#84966A]/65 text-[#F3EBDD]"
                      : "cm-glass-inset text-[#B8AD9D] hover:border-[#F3EBDD]/22 hover:text-[#F3EBDD]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold">Easy AI</span>
                    <span className="font-mono-num text-[11px] font-bold text-[#A6B58A]">1100</span>
                  </div>
                  <p className="text-[11px] text-[#B8AD9D]">Depth-4 alpha-beta</p>
                </button>

                <button
                  type="button"
                  onClick={() => setDifficulty("hard")}
                  className={`cm-btn p-3.5 rounded-xl border text-left cursor-pointer ${
                    difficulty === "hard"
                      ? "bg-[#C5A46D]/18 border-[#C5A46D]/65 text-[#F3EBDD]"
                      : "cm-glass-inset text-[#B8AD9D] hover:border-[#F3EBDD]/22 hover:text-[#F3EBDD]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold flex items-center gap-1">
                      <IconZap size={14} className="text-[#C5A46D]" /> Hard AI
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-[#C5A46D]">1800</span>
                  </div>
                  <p className="text-[11px] text-[#B8AD9D]">Iterative + TT + QSearch</p>
                </button>
              </div>
            </div>

            {/* Side */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#B8AD9D] mb-2">
                Play As
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { value: "white", glyph: "♔", label: "White", hint: "First move" },
                  { value: "random", glyph: "◐", label: "Random", hint: "50 / 50" },
                  { value: "black", glyph: "♚", label: "Black", hint: "Engine starts" },
                ].map((opt) => {
                  const active = colour === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setColour(opt.value)}
                      aria-pressed={active}
                      className={`cm-btn py-3 px-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer ${
                        active
                          ? "bg-[#84966A]/20 border-[#84966A]/65 text-[#F3EBDD]"
                          : "cm-glass-inset text-[#B8AD9D] hover:border-[#F3EBDD]/22 hover:text-[#F3EBDD]"
                      }`}
                    >
                      <span className="text-2xl leading-none text-[#F3EBDD]">{opt.glyph}</span>
                      <span className="text-xs font-bold">{opt.label}</span>
                      <span className="text-[10px] text-[#B8AD9D]">{opt.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl bg-[#C95B53]/15 border border-[#C95B53]/40 px-3.5 py-2.5 text-xs text-[#E8968F]"
              >
                <IconAlert size={15} className="text-[#C95B53] shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={startGame}
                disabled={loading}
                className="cm-btn w-full py-3 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-sm cursor-pointer disabled:opacity-50 shadow-[0_6px_18px_rgba(0,0,0,0.24)]"
              >
                {loading ? "Starting Engine…" : "Start Match →"}
              </button>
              <button
                type="button"
                onClick={() => navigate("/home")}
                className="cm-btn w-full py-2.5 rounded-xl cm-glass-inset text-[#F3EBDD] text-xs font-semibold hover:border-[#F3EBDD]/25 cursor-pointer"
              >
                ← Back to Home
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
