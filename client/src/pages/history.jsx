import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import LoadingScreen from "../components/LoadingScreen";
import { getApiUrl } from "../utils/apiUrl";
import { IconHistory } from "../components/Icons";

export default function History() {
  const navigate = useNavigate();
  const [games, setGames] = useState([]);
  const [summary, setSummary] = useState({ total: 0, wins: 0, losses: 0, draws: 0 });
  const [loading, setLoading] = useState(true);
  const [formatFilter, setFormatFilter] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");

  const token = localStorage.getItem("token");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (formatFilter !== "all") params.set("format", formatFilter);
    if (resultFilter !== "all") params.set("result", resultFilter);

    fetch(`${getApiUrl()}/api/games/history?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setGames(data.games || []);
        if (data.summary) setSummary(data.summary);
        if (formatFilter === "all" && resultFilter === "all") {
          sessionStorage.setItem("cached_history", JSON.stringify(data.games || []));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [token, formatFilter, resultFilter]);

  const formatDate = (ts) =>
    new Date(ts).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const badgeClass = (res) => {
    if (res === "win") return "bg-[#84966A]/22 text-[#A6B58A] border-[#84966A]/45";
    if (res === "loss") return "bg-[#C95B53]/16 text-[#E8968F] border-[#C95B53]/45";
    return "bg-[#C5A46D]/16 text-[#C5A46D] border-[#C5A46D]/45";
  };

  if (loading && games.length === 0) {
    return <LoadingScreen message="Loading match history..." />;
  }

  const winRate =
    summary.total > 0 ? Math.round((summary.wins / summary.total) * 100) : 0;

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      <Navbar />

      <main className="cm-page-enter w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header + Summary */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[#F3EBDD]">
              Match History
            </h1>
            <p className="text-xs text-[#B8AD9D] mt-1">
              Review your completed games and inspect every move on the analysis board
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "Total", val: summary.total, color: "text-[#F3EBDD]" },
              { label: "Wins", val: summary.wins, color: "text-[#A6B58A]" },
              { label: "Draws", val: summary.draws, color: "text-[#C5A46D]" },
              { label: "Win %", val: `${winRate}%`, color: "text-[#F3EBDD]" },
            ].map((s) => (
              <div
                key={s.label}
                className="px-3.5 py-2.5 rounded-xl cm-glass-card text-center"
              >
                <div className={`font-mono-num text-base font-bold ${s.color}`}>{s.val}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#B8AD9D] mt-0.5">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl cm-glass-card">
          <div className="flex items-center gap-1.5 flex-wrap">
            {["all", "bullet", "blitz", "rapid"].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormatFilter(f)}
                className={`cm-btn px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  formatFilter === f
                    ? "bg-[#84966A]/24 text-[#A6B58A] border border-[#84966A]/55"
                    : "text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/[0.06] border border-transparent"
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {["all", "win", "draw", "loss"].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setResultFilter(r)}
                className={`cm-btn px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  resultFilter === r
                    ? "cm-glass-inset text-[#F3EBDD] border-[#F3EBDD]/24"
                    : "text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/[0.06] border border-transparent"
                }`}
              >
                {r === "all" ? "All Results" : r}
              </button>
            ))}
          </div>
        </div>

        {/* Empty State */}
        {games.length === 0 ? (
          <div className="rounded-2xl cm-glass-primary p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl cm-glass-inset text-[#C5A46D] flex items-center justify-center mx-auto">
              <IconHistory size={22} />
            </div>
            <h2 className="font-heading text-lg font-bold text-[#F3EBDD]">No matches found</h2>
            <p className="text-xs text-[#B8AD9D]">
              {formatFilter !== "all" || resultFilter !== "all"
                ? "Try clearing your filters to see more games."
                : "Play a ranked or friend match to start building your history."}
            </p>
            <button
              type="button"
              onClick={() => navigate("/home")}
              className="cm-btn mt-2 px-5 py-2.5 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs cursor-pointer"
            >
              Play a Match →
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block rounded-2xl cm-glass-primary overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#241D17]/65 text-[11px] font-bold uppercase tracking-wider text-[#B8AD9D] border-b border-[#F3EBDD]/12">
                  <tr>
                    <th className="py-3.5 px-5">Result</th>
                    <th className="py-3.5 px-4">Opponent</th>
                    <th className="py-3.5 px-4">Format</th>
                    <th className="py-3.5 px-4">Rating</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-5 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EBDD]/10">
                  {games.map((g) => (
                    <tr
                      key={g.game_id}
                      onClick={() => navigate(`/analysis/${g.game_id}`)}
                      className="hover:bg-[#F3EBDD]/[0.05] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase border ${badgeClass(
                            g.result
                          )}`}
                        >
                          {g.result}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 font-semibold text-[#F3EBDD]">
                          <span className="text-sm text-[#F3EBDD]">
                            {g.user_colour === "white" ? "♔" : "♚"}
                          </span>
                          <span>{g.opponent_username}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 capitalize text-[#F3EBDD]/90 font-medium">
                        {g.game_type}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num">
                        <span
                          className={`font-bold ${
                            g.rating_change >= 0 ? "text-[#A6B58A]" : "text-[#E8968F]"
                          }`}
                        >
                          {g.rating_change >= 0 ? `+${g.rating_change}` : g.rating_change}
                        </span>
                        <span className="text-[#B8AD9D] ml-2">({g.rating_after})</span>
                      </td>
                      <td className="py-3.5 px-4 text-[#B8AD9D]">{formatDate(g.ended_at)}</td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/analysis/${g.game_id}`);
                          }}
                          className="cm-btn px-3 py-1.5 rounded-lg cm-glass-inset hover:border-[#84966A]/65 hover:text-[#A6B58A] text-[#F3EBDD] font-semibold cursor-pointer"
                        >
                          Analyze →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-2.5">
              {games.map((g) => (
                <button
                  key={g.game_id}
                  type="button"
                  onClick={() => navigate(`/analysis/${g.game_id}`)}
                  className="cm-btn w-full text-left p-4 rounded-2xl cm-glass-card hover:border-[#F3EBDD]/24 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase border shrink-0 ${badgeClass(
                        g.result
                      )}`}
                    >
                      {g.result}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#F3EBDD] truncate">
                        {g.user_colour === "white" ? "♔" : "♚"} {g.opponent_username}
                      </div>
                      <div className="text-[11px] text-[#B8AD9D] capitalize mt-0.5">
                        {g.game_type} · {formatDate(g.ended_at)}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 font-mono-num">
                    <div
                      className={`text-xs font-bold ${
                        g.rating_change >= 0 ? "text-[#A6B58A]" : "text-[#E8968F]"
                      }`}
                    >
                      {g.rating_change >= 0 ? `+${g.rating_change}` : g.rating_change}
                    </div>
                    <div className="text-[11px] text-[#B8AD9D]">{g.rating_after}</div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
