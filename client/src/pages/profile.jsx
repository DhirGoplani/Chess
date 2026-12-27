import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { getApiUrl } from "../utils/apiUrl";
import { showToast } from "../utils/toast";
import {
  IconUsers,
  IconHistory,
  IconShield,
  IconZap,
  IconFlame,
  IconClock,
  IconCheck,
  IconAlert,
} from "../components/Icons";

export default function Profile() {
  const navigate = useNavigate();

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  });
  const [stats, setStats] = useState(null);
  const [ratingHistory, setRatingHistory] = useState([]);
  const [chartFormat, setChartFormat] = useState("all");
  const [friendsList, setFriendsList] = useState([]);
  const [recentGames, setRecentGames] = useState([]);
  const [loadingGames, setLoadingGames] = useState(true);

  // Change password form state
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");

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
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const { stats: st, ratingHistory: rh, ...userFields } = data;
        setUser(userFields);
        setStats(st || null);
        setRatingHistory(rh || []);
        localStorage.setItem("user", JSON.stringify(userFields));
      })
      .catch(() => {});

    fetch(`${getApiUrl()}/api/friends/list`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.friends) setFriendsList(data.friends);
      })
      .catch(() => {});

    fetch(`${getApiUrl()}/api/games/history?limit=5`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.games) setRecentGames(data.games.slice(0, 5));
      })
      .catch(() => {})
      .finally(() => setLoadingGames(false));
  }, [navigate]);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError("");
    setPwSuccess("");
    if (!oldPassword || newPassword.length < 6) {
      setPwError("Enter your current password and a new password of at least 6 characters.");
      return;
    }

    setPwLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${getApiUrl()}/api/auth/changepassword`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwError(data.message || "Failed to update password.");
      } else {
        setPwSuccess("Password updated successfully.");
        setOldPassword("");
        setNewPassword("");
        showToast("Password updated", "success");
      }
    } catch {
      setPwError("Network error updating password.");
    } finally {
      setPwLoading(false);
    }
  };

  const joinDate = user.created_at
    ? new Date(user.created_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

  const formatRecord = (fmt) => {
    const row = stats?.byFormat?.find((b) => b.game_type === fmt);
    if (!row) return "0 games";
    return `${row.wins}W · ${row.draws}D · ${row.losses}L`;
  };

  const ratings = [
    { id: "bullet", name: "Bullet", Icon: IconZap, rating: user.bullet_rating ?? 800, color: "text-[#C5A46D]", bg: "bg-[#C5A46D]/16 border-[#C5A46D]/40" },
    { id: "blitz", name: "Blitz", Icon: IconFlame, rating: user.blitz_rating ?? 800, color: "text-[#A6B58A]", bg: "bg-[#84966A]/20 border-[#84966A]/45" },
    { id: "rapid", name: "Rapid", Icon: IconClock, rating: user.rapid_rating ?? 800, color: "text-[#F3EBDD]", bg: "bg-[#F3EBDD]/14 border-[#F3EBDD]/32" },
  ];

  const filteredHistory = useMemo(() => {
    if (chartFormat === "all") return ratingHistory;
    return ratingHistory.filter((r) => r.game_type === chartFormat);
  }, [ratingHistory, chartFormat]);

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      <Navbar user={user} />

      <main className="cm-page-enter w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Profile Header Card */}
        <section className="rounded-2xl cm-glass-primary p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-2xl cm-glass-inset border-[#C5A46D]/50 flex items-center justify-center shrink-0">
              <span className="font-editorial text-3xl font-bold text-[#F3EBDD]">
                {(user.username?.[0] || "P").toUpperCase()}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#F3EBDD] truncate">
                  {user.username}
                </h1>
                <span className="px-2 py-0.5 rounded-md cm-glass-inset border-[#C5A46D]/40 text-[#C5A46D] text-[10px] font-bold uppercase tracking-wider">
                  Club Member
                </span>
              </div>
              <p className="text-xs text-[#B8AD9D] mt-1 truncate">
                {user.name ? `${user.name} · ` : ""}
                {user.email}
              </p>
              <div className="flex items-center gap-4 text-xs text-[#B8AD9D] mt-2.5 flex-wrap">
                <span>Joined {joinDate}</span>
                <span>•</span>
                <span>{stats?.total_games ?? 0} rated games</span>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => navigate("/friends")}
                  className="text-[#F3EBDD] hover:text-[#C5A46D] font-semibold transition-colors cursor-pointer"
                >
                  {friendsList.length} {friendsList.length === 1 ? "Friend" : "Friends"}
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/history")}
            className="cm-btn px-4 py-2.5 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <IconHistory size={15} /> Match History
          </button>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns */}
          <div className="lg:col-span-2 space-y-6">
            {/* Ratings Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {ratings.map((r) => {
                const RIcon = r.Icon;
                return (
                  <div
                    key={r.id}
                    className="p-4 rounded-2xl cm-glass-card cm-glass-card-interactive space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-xs font-bold text-[#F3EBDD] flex items-center gap-2">
                        <span className={`w-7 h-7 rounded-lg border flex items-center justify-center ${r.bg} ${r.color}`}>
                          <RIcon size={14} />
                        </span>
                        {r.name}
                      </span>
                      <span className="text-[11px] text-[#B8AD9D]">{formatRecord(r.id)}</span>
                    </div>
                    <div className={`font-mono-num text-3xl font-extrabold ${r.color}`}>
                      {r.rating}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ELO Progression Chart */}
            <div className="rounded-2xl cm-glass-card p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="font-heading text-sm font-bold text-[#F3EBDD]">ELO Rating History</h2>
                  <p className="text-xs text-[#B8AD9D]">Last {filteredHistory.length} rated matches</p>
                </div>
                <div className="flex gap-1">
                  {["all", "bullet", "blitz", "rapid"].map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setChartFormat(fmt)}
                      className={`cm-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer ${
                        chartFormat === fmt
                          ? "bg-[#84966A]/22 text-[#A6B58A] border border-[#84966A]/55"
                          : "text-[#B8AD9D] hover:text-[#F3EBDD] border border-transparent"
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <RatingChart points={filteredHistory} />
            </div>

            {/* Recent Matches */}
            <div className="rounded-2xl cm-glass-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F3EBDD]/12 flex items-center justify-between">
                <h2 className="font-heading text-sm font-bold text-[#F3EBDD]">Recent Matches</h2>
                <button
                  type="button"
                  onClick={() => navigate("/history")}
                  className="text-xs font-semibold text-[#C5A46D] hover:text-[#F3EBDD] transition-colors cursor-pointer"
                >
                  View All →
                </button>
              </div>

              {loadingGames ? (
                <div className="p-8 text-center text-xs text-[#B8AD9D]">Loading games…</div>
              ) : recentGames.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#B8AD9D]">
                  No completed matches yet.
                </div>
              ) : (
                <div className="divide-y divide-[#F3EBDD]/10">
                  {recentGames.map((g) => (
                    <div
                      key={g.game_id}
                      onClick={() => navigate(`/analysis/${g.game_id}`)}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F3EBDD]/[0.05] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            g.result === "win"
                              ? "bg-[#84966A]/22 text-[#A6B58A] border-[#84966A]/45"
                              : g.result === "draw"
                              ? "bg-[#C5A46D]/16 text-[#C5A46D] border-[#C5A46D]/45"
                              : "bg-[#C95B53]/16 text-[#E8968F] border-[#C95B53]/45"
                          }`}
                        >
                          {g.result}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#F3EBDD] truncate">
                            vs {g.opponent_username}
                          </div>
                          <div className="text-[11px] text-[#B8AD9D] capitalize">{g.game_type}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`font-mono-num text-xs font-bold ${
                            g.rating_change >= 0 ? "text-[#A6B58A]" : "text-[#E8968F]"
                          }`}
                        >
                          {g.rating_change >= 0 ? `+${g.rating_change}` : g.rating_change}
                        </span>
                        <span className="text-xs text-[#B8AD9D]">Review →</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Friends Summary */}
            <div className="rounded-2xl cm-glass-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[#B8AD9D] flex items-center gap-1.5">
                  <IconUsers size={14} className="text-[#C5A46D]" /> Friends ({friendsList.length})
                </h2>
                <button
                  type="button"
                  onClick={() => navigate("/friends")}
                  className="text-xs font-semibold text-[#C5A46D] hover:text-[#F3EBDD] transition-colors cursor-pointer"
                >
                  Manage →
                </button>
              </div>

              {friendsList.filter((f) => f.isOnline).length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {friendsList
                    .filter((f) => f.isOnline)
                    .slice(0, 4)
                    .map((friend) => (
                      <button
                        key={friend.id}
                        type="button"
                        onClick={() => navigate("/friends")}
                        className="cm-btn p-2.5 rounded-xl cm-glass-inset hover:border-[#84966A]/60 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <span className="w-2 h-2 rounded-full bg-[#84966A] shrink-0" />
                        <span className="text-xs font-semibold text-[#F3EBDD] truncate">
                          {friend.username}
                        </span>
                      </button>
                    ))}
                </div>
              ) : (
                <p className="text-xs text-[#B8AD9D]">
                  {friendsList.length > 0
                    ? "No friends online right now."
                    : "Add friends to challenge them to direct matches."}
                </p>
              )}
            </div>

            {/* Security / Change Password */}
            <div className="rounded-2xl cm-glass-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <IconShield size={16} className="text-[#C5A46D]" />
                <h2 className="font-heading text-sm font-bold text-[#F3EBDD]">Account Security</h2>
              </div>

              {user?.has_password === false && (
                <p className="text-xs text-[#B8AD9D] leading-relaxed">
                  You sign in with Google, so this account has no password.{" "}
                  <Link to="/forgot-password" className="font-semibold text-[#C5A46D] hover:text-[#F3EBDD]">
                    Set one by email
                  </Link>{" "}
                  if you also want to sign in without Google.
                </p>
              )}

              {user?.has_password && (
              <form onSubmit={handleChangePassword} className="space-y-3" noValidate>
                <div>
                  <label htmlFor="oldPw" className="block text-[11px] font-semibold text-[#B8AD9D] mb-1">
                    Current Password
                  </label>
                  <input
                    id="oldPw"
                    type="password"
                    autoComplete="current-password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="••••••••"
                    className="cm-input px-3"
                    disabled={pwLoading}
                  />
                </div>
                <div>
                  <label htmlFor="newPw" className="block text-[11px] font-semibold text-[#B8AD9D] mb-1">
                    New Password
                  </label>
                  <input
                    id="newPw"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="cm-input px-3"
                    disabled={pwLoading}
                  />
                </div>

                {pwError && (
                  <div className="flex items-center gap-2 rounded-lg bg-[#C95B53]/15 border border-[#C95B53]/40 px-3 py-2 text-[11px] text-[#E8968F]">
                    <IconAlert size={13} className="shrink-0" />
                    <span>{pwError}</span>
                  </div>
                )}
                {pwSuccess && (
                  <div className="flex items-center gap-2 rounded-lg bg-[#84966A]/18 border border-[#84966A]/45 px-3 py-2 text-[11px] text-[#A6B58A]">
                    <IconCheck size={13} className="shrink-0" />
                    <span>{pwSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={pwLoading}
                  className="cm-btn w-full py-2.5 rounded-xl cm-glass-inset hover:border-[#F3EBDD]/25 text-xs font-bold text-[#F3EBDD] cursor-pointer disabled:opacity-50"
                >
                  {pwLoading ? "Updating…" : "Update Password"}
                </button>
              </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function RatingChart({ points }) {
  if (!points || points.length === 0) {
    return (
      <div className="h-36 rounded-xl cm-glass-inset flex items-center justify-center text-xs text-[#B8AD9D]">
        Play rated matches to see your ELO progression chart.
      </div>
    );
  }

  const values = points.map((p) => p.rating_after);
  const minVal = Math.min(...values) - 15;
  const maxVal = Math.max(...values) + 15;
  const range = Math.max(10, maxVal - minVal);

  const width = 560;
  const height = 140;
  const padX = 16;
  const padY = 16;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (i / (points.length - 1)) * (width - padX * 2);
    const y =
      padY + (1 - (p.rating_after - minVal) / range) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`).join(" ");
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`
      : "";

  return (
    <div className="rounded-xl cm-glass-inset p-3">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
        <defs>
          <linearGradient id="eloFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#84966A" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#84966A" stopOpacity="0" />
          </linearGradient>
        </defs>
        {areaPath && <path d={areaPath} fill="url(#eloFill)" />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#84966A"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coords.map((c, i) => (
          <circle key={i} cx={c.x} cy={c.y} r="3.5" fill="#C5A46D" stroke="#241D17" strokeWidth="1.5">
            <title>{`${c.game_type}: ${c.rating_after} (${c.change >= 0 ? "+" : ""}${c.change})`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}