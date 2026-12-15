import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { connectSocket } from "../socket/socket";
import { getApiUrl } from "../utils/apiUrl";
import { IconZap, IconFlame, IconClock, IconCpu, IconUsers, IconHistory, IconTrophy } from "../components/Icons";

const FORMATS = [
  {
    id: "bullet",
    label: "Bullet",
    Icon: IconZap,
    desc: "High-speed tactical instincts",
    ratingKey: "bullet_rating",
    timeControls: [{ label: "1 min", ms: 60000 }],
    badge: "text-[#C5A46D] bg-[#C5A46D]/14 border-[#C5A46D]/35",
    ring: "hover:border-[#C5A46D]/55",
    activePill: "border-[#C5A46D]/65 bg-[#C5A46D]/18 text-[#F3EBDD]",
    cta: "bg-[#C5A46D] hover:bg-[#D4B47C] text-[#241D17]",
    valColor: "text-[#C5A46D]",
  },
  {
    id: "blitz",
    label: "Blitz",
    Icon: IconFlame,
    desc: "Balanced speed and precision",
    ratingKey: "blitz_rating",
    timeControls: [
      { label: "3 min", ms: 180000 },
      { label: "5 min", ms: 300000 },
    ],
    badge: "text-[#A6B58A] bg-[#84966A]/18 border-[#84966A]/45",
    ring: "hover:border-[#84966A]/65",
    activePill: "border-[#84966A]/65 bg-[#84966A]/22 text-[#F3EBDD]",
    cta: "bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17]",
    valColor: "text-[#A6B58A]",
  },
  {
    id: "rapid",
    label: "Rapid",
    Icon: IconClock,
    desc: "Deep calculation and strategy",
    ratingKey: "rapid_rating",
    timeControls: [
      { label: "10 min", ms: 600000 },
      { label: "15 min", ms: 900000 },
      { label: "30 min", ms: 1800000 },
    ],
    badge: "text-[#F3EBDD] bg-[#F3EBDD]/12 border-[#F3EBDD]/28",
    ring: "hover:border-[#F3EBDD]/45",
    activePill: "border-[#F3EBDD]/55 bg-[#F3EBDD]/14 text-[#F3EBDD]",
    cta: "bg-[#F3EBDD] hover:bg-white text-[#241D17]",
    valColor: "text-[#F3EBDD]",
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  });
  const [stats, setStats] = useState(null);
  const [selectedTime, setSelectedTime] = useState({
    bullet: 60000,
    blitz: 180000,
    rapid: 600000,
  });

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/");
      return;
    }
    connectSocket();

    fetch(`${getApiUrl()}/api/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then((res) => {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/");
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (!data) return;
        const { stats: userStats, ratingHistory: _rh, ...userFields } = data;
        setUser(userFields);
        setStats(userStats || null);
        localStorage.setItem("user", JSON.stringify(userFields));
      })
      .catch(() => {});
  }, [navigate]);

  const handlePlay = (format) => {
    localStorage.setItem("selectedFormat", format);
    localStorage.setItem("selectedTimeControl", String(selectedTime[format]));
    navigate("/lobby");
  };

  const winRate =
    stats && stats.total_games > 0
      ? Math.round((stats.wins / stats.total_games) * 100)
      : null;

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      <Navbar user={user} />

      <main className="cm-page-enter flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* Hero + Live Rating Strip */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full cm-glass-card text-[#A6B58A] text-[11px] font-bold uppercase tracking-wider mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#84966A] animate-pulse" />
              Clubhouse · Ready to play
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight text-[#F3EBDD]">
              Welcome back, <span className="text-[#C5A46D]">{user.name || user.username || "Player"}</span>
            </h1>
            <p className="text-sm text-[#B8AD9D] mt-1.5">
              Choose a time control for ranked matchmaking or test yourself against the C++ engine.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            {[
              { label: "Bullet", val: user.bullet_rating ?? 800, color: "text-[#C5A46D]" },
              { label: "Blitz", val: user.blitz_rating ?? 800, color: "text-[#A6B58A]" },
              { label: "Rapid", val: user.rapid_rating ?? 800, color: "text-[#F3EBDD]" },
              {
                label: "Win Rate",
                val: winRate !== null ? `${winRate}%` : `${stats?.total_games ?? 0} games`,
                color: "text-[#F3EBDD]",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="px-4 py-3 rounded-xl cm-glass-card min-w-[100px]"
              >
                <div className={`font-mono-num text-lg font-bold leading-none ${item.color}`}>
                  {item.val}
                </div>
                <div className="text-[11px] font-semibold text-[#B8AD9D] uppercase tracking-wider mt-1.5">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Ranked Multiplayer Formats */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-xs font-bold uppercase tracking-widest text-[#B8AD9D]">
              Ranked Multiplayer
            </h2>
            <span className="text-xs text-[#B8AD9D]">ELO-matched · Real-time clocks</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FORMATS.map((f) => {
              const FIcon = f.Icon;
              return (
                <div
                  key={f.id}
                  className={`rounded-2xl cm-glass-card cm-glass-card-interactive ${f.ring} p-5 flex flex-col gap-4`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${f.badge}`}>
                        <FIcon size={20} />
                      </div>
                      <div>
                        <h3 className="font-heading text-base font-bold text-[#F3EBDD]">{f.label}</h3>
                        <p className="text-xs text-[#B8AD9D]">{f.desc}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl cm-glass-inset">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B8AD9D]">
                      Rating
                    </span>
                    <span className={`font-mono-num text-xl font-bold ${f.valColor}`}>
                      {user[f.ratingKey] ?? 800}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    {f.timeControls.map((tc) => {
                      const active = selectedTime[f.id] === tc.ms;
                      return (
                        <button
                          key={tc.ms}
                          type="button"
                          onClick={() => setSelectedTime((prev) => ({ ...prev, [f.id]: tc.ms }))}
                          className={`cm-btn flex-1 py-2 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                            active
                              ? f.activePill
                              : "cm-glass-inset text-[#B8AD9D] hover:text-[#F3EBDD] hover:border-[#F3EBDD]/22"
                          }`}
                        >
                          {tc.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePlay(f.id)}
                    className={`cm-btn w-full py-2.5 rounded-xl font-bold text-sm cursor-pointer mt-auto shadow-[0_6px_18px_rgba(0,0,0,0.22)] ${f.cta}`}
                  >
                    Play {f.label} →
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Player vs Computer + Quick Links */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl cm-glass-primary border-[#C5A46D]/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl cm-glass-inset border-[#C5A46D]/45 text-[#C5A46D] flex items-center justify-center shrink-0">
                <IconCpu size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-heading text-lg font-bold text-[#F3EBDD]">Play vs C++ Chess Engine</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#84966A]/18 text-[#A6B58A] border border-[#84966A]/40">
                    1100 ELO
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C5A46D]/16 text-[#C5A46D] border border-[#C5A46D]/40">
                    1800 ELO
                  </span>
                </div>
                <p className="text-xs text-[#B8AD9D] leading-relaxed max-w-lg">
                  Custom bitboard C++ engine with alpha-beta pruning, quiescence search, and transposition tables. Play as White or Black at your own pace.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/pvc")}
              className="cm-btn shrink-0 px-5 py-3 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-sm cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.25)]"
            >
              Challenge AI →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <button
              type="button"
              onClick={() => navigate("/friends")}
              className="p-4 rounded-2xl cm-glass-card cm-glass-card-interactive hover:border-[#84966A]/55 flex items-center justify-between text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl cm-glass-inset text-[#A6B58A] flex items-center justify-center">
                  <IconUsers size={18} />
                </div>
                <div>
                  <div className="font-heading text-sm font-bold text-[#F3EBDD]">Friends & Challenges</div>
                  <div className="text-xs text-[#B8AD9D]">Invite friends to live games</div>
                </div>
              </div>
              <span className="text-[#B8AD9D] group-hover:text-[#C5A46D] transition-colors">→</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/history")}
              className="p-4 rounded-2xl cm-glass-card cm-glass-card-interactive hover:border-[#C5A46D]/55 flex items-center justify-between text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl cm-glass-inset text-[#C5A46D] flex items-center justify-center">
                  {stats?.total_games > 0 ? <IconTrophy size={18} /> : <IconHistory size={18} />}
                </div>
                <div>
                  <div className="font-heading text-sm font-bold text-[#F3EBDD]">Match History & Analysis</div>
                  <div className="text-xs text-[#B8AD9D]">
                    {stats ? `${stats.wins}W · ${stats.draws}D · ${stats.losses}L` : "Review past games move-by-move"}
                  </div>
                </div>
              </div>
              <span className="text-[#B8AD9D] group-hover:text-[#C5A46D] transition-colors">→</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
