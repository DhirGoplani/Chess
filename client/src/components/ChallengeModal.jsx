import { useState } from "react";
import Modal from "./Modal";
import { IconSwords, IconX, IconZap, IconFlame, IconClock } from "./Icons";

const FORMATS = [
  {
    id: "bullet",
    label: "Bullet",
    Icon: IconZap,
    color: "text-[#C5A46D] border-[#C5A46D]/60 bg-[#C5A46D]/16",
    btn: "bg-[#C5A46D] hover:bg-[#D4B47C] text-[#241D17]",
    timeControls: [{ label: "1 min", ms: 60000 }],
  },
  {
    id: "blitz",
    label: "Blitz",
    Icon: IconFlame,
    color: "text-[#A6B58A] border-[#84966A]/65 bg-[#84966A]/18",
    btn: "bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17]",
    timeControls: [
      { label: "3 min", ms: 180000 },
      { label: "5 min", ms: 300000 },
    ],
  },
  {
    id: "rapid",
    label: "Rapid",
    Icon: IconClock,
    color: "text-[#F3EBDD] border-[#F3EBDD]/45 bg-[#F3EBDD]/12",
    btn: "bg-[#F3EBDD] hover:bg-white text-[#241D17]",
    timeControls: [
      { label: "10 min", ms: 600000 },
      { label: "15 min", ms: 900000 },
      { label: "30 min", ms: 1800000 },
    ],
  },
];

export default function ChallengeModal({ friend, onClose, onSendChallenge }) {
  const [selectedFormat, setSelectedFormat] = useState("blitz");
  const [selectedTime, setSelectedTime] = useState(300000);

  const currentFormatObj = FORMATS.find((f) => f.id === selectedFormat) || FORMATS[1];

  const handleFormatChange = (fmtId) => {
    setSelectedFormat(fmtId);
    const fmt = FORMATS.find((f) => f.id === fmtId);
    if (fmt?.timeControls.length) {
      setSelectedTime(fmt.timeControls[0].ms);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!friend) return;
    onSendChallenge({
      friendId: friend.id,
      friendUsername: friend.username,
      format: selectedFormat,
      timeControl: selectedTime,
    });
  };

  return (
    <Modal isOpen={!!friend} onClose={onClose} titleId="challenge-modal-title" maxWidthClass="max-w-md">
      {friend && (
        <div className="p-6">
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#F3EBDD]/12">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl cm-glass-inset border-[#C5A46D]/40 flex items-center justify-center text-[#C5A46D]">
                <IconSwords size={18} />
              </div>
              <div>
                <h1 id="challenge-modal-title" className="font-heading text-base font-bold text-[#F3EBDD]">
                  Challenge {friend.username}
                </h1>
                <p className="text-xs text-[#B8AD9D]">Choose format & time control</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close challenge modal"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/10 transition-colors cursor-pointer"
            >
              <IconX size={16} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#B8AD9D] mb-2.5">
                Game Format
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {FORMATS.map((f) => {
                  const isSelected = selectedFormat === f.id;
                  const FIcon = f.Icon;
                  return (
                    <button
                      type="button"
                      key={f.id}
                      onClick={() => handleFormatChange(f.id)}
                      className={`cm-btn flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        isSelected
                          ? f.color
                          : "cm-glass-inset text-[#B8AD9D] hover:text-[#F3EBDD] hover:border-[#F3EBDD]/22"
                      }`}
                    >
                      <FIcon size={18} />
                      <span>{f.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#B8AD9D] mb-2.5">
                Time Control
              </p>
              <div className="flex gap-2">
                {currentFormatObj.timeControls.map((tc) => {
                  const isSelected = selectedTime === tc.ms;
                  return (
                    <button
                      type="button"
                      key={tc.ms}
                      onClick={() => setSelectedTime(tc.ms)}
                      className={`cm-btn flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        isSelected
                          ? currentFormatObj.color
                          : "cm-glass-inset text-[#B8AD9D] hover:text-[#F3EBDD] hover:border-[#F3EBDD]/22"
                      }`}
                    >
                      {tc.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3 rounded-xl cm-glass-inset text-xs">
              <span className="text-[#B8AD9D] font-medium">Match Setup</span>
              <span className="font-bold text-[#F3EBDD]">
                {currentFormatObj.label} · {Math.round(selectedTime / 60000)} min
              </span>
            </div>

            <button
              type="submit"
              className={`cm-btn w-full py-3 rounded-xl text-sm font-bold cursor-pointer shadow-sm ${currentFormatObj.btn}`}
            >
              Send Challenge →
            </button>
          </form>
        </div>
      )}
    </Modal>
  );
}
