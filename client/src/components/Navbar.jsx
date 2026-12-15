import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Logo from "./Logo";
import SettingsModal from "./SettingsModal";
import { IconUsers, IconHistory, IconUser, IconLogOut, IconSettings, IconMenu, IconX, IconCpu, IconZap } from "./Icons";
import { connectSocket, disconnectSocket } from "../socket/socket";
import { showToast } from "../utils/toast";

export default function Navbar({ user: propUser }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("token")) {
      connectSocket();
    }
  }, [location.pathname]);

  const user = propUser || JSON.parse(localStorage.getItem("user") || "{}");

  const handleLogout = () => {
    disconnectSocket();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("gameInfo");
    sessionStorage.clear();
    showToast("Signed out", "info");
    navigate("/");
  };

  const navItems = [
    { label: "Play", path: "/home", icon: null },
    { label: "vs AI", path: "/pvc", icon: IconCpu },
    { label: "Friends", path: "/friends", icon: IconUsers },
    { label: "History", path: "/history", icon: IconHistory },
    { label: "Analyze", path: "/analysis", icon: IconZap },
  ];

  const isActive = (path) =>
    path === "/analysis"
      ? location.pathname.startsWith("/analysis")
      : location.pathname === path;

  return (
    <>
      <header className="sticky top-0 z-30 w-full cm-glass-nav">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate("/home")}
            className="flex items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A46D] rounded-lg"
          >
            <Logo size={32} />
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`cm-btn font-heading px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-[#84966A]/22 text-[#F3EBDD] border border-[#84966A]/55 shadow-[inset_0_1px_0_rgba(243,235,221,0.1)]"
                      : "text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/[0.06] border border-transparent"
                  }`}
                >
                  {Icon && <Icon size={15} className={active ? "text-[#A6B58A]" : ""} />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop Right Controls */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open sound settings"
              title="Sound Settings"
              className="cm-btn w-9 h-9 rounded-xl flex items-center justify-center text-[#B8AD9D] hover:text-[#F3EBDD] cm-glass-inset hover:border-[#F3EBDD]/22 cursor-pointer shrink-0"
            >
              <IconSettings size={16} />
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className={`cm-btn font-heading px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                isActive("/profile")
                  ? "bg-[#302820]/85 border-[#C5A46D]/60 text-[#F3EBDD]"
                  : "cm-glass-inset text-[#F3EBDD] hover:border-[#F3EBDD]/24"
              }`}
            >
              <span className="w-5 h-5 rounded-md bg-[#302820] border border-[#C5A46D]/45 text-[#C5A46D] flex items-center justify-center text-[11px] font-bold shrink-0">
                {(user.username?.[0] || "P").toUpperCase()}
              </span>
              <span className="max-w-[150px] truncate">{user.username || "Profile"}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="cm-btn px-3 py-2 rounded-xl text-xs font-semibold text-[#B8AD9D] hover:text-[#E8968F] hover:bg-[#C95B53]/15 border border-transparent hover:border-[#C95B53]/35 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <IconLogOut size={15} />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Mobile & Tablet Buttons */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="w-9 h-9 rounded-xl flex items-center justify-center cm-glass-inset text-[#F3EBDD]"
            >
              <IconSettings size={16} />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
              className="w-9 h-9 rounded-xl flex items-center justify-center cm-glass-inset text-[#F3EBDD]"
            >
              {menuOpen ? <IconX size={18} /> : <IconMenu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer */}
        {menuOpen && (
          <div className="lg:hidden border-t border-[#F3EBDD]/12 bg-[#241D17]/95 backdrop-blur-2xl px-4 py-4 space-y-2 animate-[slideDown_0.18s_cubic-bezier(0.22,1,0.36,1)_both]">
            <button
              type="button"
              onClick={() => { setMenuOpen(false); navigate("/profile"); }}
              className="w-full flex items-center justify-between p-3 rounded-xl cm-glass-card text-left"
            >
              <div className="flex items-center gap-2.5">
                <IconUser size={16} className="text-[#C5A46D]" />
                <span className="text-sm font-semibold text-[#F3EBDD]">{user.username || "Profile"}</span>
              </div>
              <span className="text-xs text-[#B8AD9D]">Profile →</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => { setMenuOpen(false); navigate(item.path); }}
                    className={`font-heading p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                      active
                        ? "bg-[#84966A]/22 border-[#84966A]/55 text-[#F3EBDD]"
                        : "cm-glass-inset text-[#B8AD9D]"
                    }`}
                  >
                    {Icon && <Icon size={15} className={active ? "text-[#A6B58A]" : ""} />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => { setMenuOpen(false); handleLogout(); }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#C95B53]/14 border border-[#C95B53]/35 text-[#E8968F] text-xs font-semibold flex items-center justify-center gap-2"
            >
              <IconLogOut size={15} /> Sign Out
            </button>
          </div>
        )}
      </header>

      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
