import { useNavigate } from "react-router-dom";
import Modal from "./Modal";
import { IconHistory, IconX } from "./Icons";

export default function ProfileModal({ isOpen, onClose, user, onNavigateHistory }) {
  const navigate = useNavigate();
  if (!user) return null;

  const joinDate = user.created_at
    ? new Date(user.created_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Member";

  const ratings = [
    { id: "bullet", name: "Bullet", rating: user.bullet_rating ?? 800, color: "text-[#C5A46D]" },
    { id: "blitz", name: "Blitz", rating: user.blitz_rating ?? 800, color: "text-[#A6B58A]" },
    { id: "rapid", name: "Rapid", rating: user.rapid_rating ?? 800, color: "text-[#F3EBDD]" },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId="profile-modal-title" maxWidthClass="max-w-lg">
      <div className="p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl cm-glass-inset border-[#C5A46D]/45 flex items-center justify-center font-editorial text-2xl font-bold text-[#F3EBDD]">
              {(user.username?.[0] || "P").toUpperCase()}
            </div>
            <div>
              <h1 id="profile-modal-title" className="font-heading text-xl font-bold text-[#F3EBDD]">
                {user.username}
              </h1>
              <p className="text-xs text-[#B8AD9D]">Joined {joinDate}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/10 transition-colors cursor-pointer"
          >
            <IconX size={16} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {ratings.map((r) => (
            <div key={r.id} className="p-3.5 rounded-xl cm-glass-inset text-center">
              <div className="text-[11px] font-semibold text-[#B8AD9D]">{r.name}</div>
              <div className={`font-mono-num text-xl font-bold mt-1 ${r.color}`}>{r.rating}</div>
            </div>
          ))}
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onNavigateHistory) onNavigateHistory();
              else navigate("/history");
            }}
            className="cm-btn flex-1 py-2.5 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <IconHistory size={15} /> Match History
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate("/profile");
            }}
            className="cm-btn px-4 py-2.5 rounded-xl cm-glass-inset hover:border-[#F3EBDD]/25 text-[#F3EBDD] text-xs font-semibold cursor-pointer"
          >
            Full Profile
          </button>
        </div>
      </div>
    </Modal>
  );
}
