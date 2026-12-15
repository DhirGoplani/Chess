import { useState } from "react";
import Modal from "./Modal";
import { IconSettings, IconX } from "./Icons";
import { getSoundMode, setSoundMode, playSound } from "../utils/sound";

const SOUND_OPTIONS = [
  {
    id: "classic",
    label: "Classic",
    desc: "Traditional wooden & understated chess sounds",
    icon: "♟",
    accent: "text-[#A6B58A] border-[#84966A]/60 bg-[#84966A]/18",
    dot: "bg-[#84966A] border-[#A6B58A]",
  },
  {
    id: "goofy",
    label: "Goofy",
    desc: "Playful reaction & meme sound pack",
    icon: "🎭",
    accent: "text-[#C5A46D] border-[#C5A46D]/60 bg-[#C5A46D]/16",
    dot: "bg-[#C5A46D] border-[#C5A46D]",
  },
  {
    id: "off",
    label: "Muted",
    desc: "No sound effects during games",
    icon: "🔇",
    accent: "text-[#F3EBDD] border-[#F3EBDD]/28 bg-[#F3EBDD]/[0.08]",
    dot: "bg-[#B8AD9D] border-[#B8AD9D]",
  },
];

export default function SettingsModal({ isOpen, onClose }) {
  const [mode, setMode] = useState(getSoundMode());

  const handleSelect = (id) => {
    setMode(id);
    setSoundMode(id);
    playSound("check");
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId="settings-modal-title" maxWidthClass="max-w-md">
      <div className="p-6">
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#F3EBDD]/12">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl cm-glass-inset border-[#C5A46D]/35 flex items-center justify-center text-[#C5A46D]">
              <IconSettings size={18} />
            </div>
            <div>
              <h1 id="settings-modal-title" className="font-heading text-base font-bold text-[#F3EBDD]">
                Settings
              </h1>
              <p className="text-xs text-[#B8AD9D]">Audio & gameplay preferences</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/10 transition-colors cursor-pointer"
          >
            <IconX size={16} />
          </button>
        </div>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#B8AD9D] mb-3">
            Move & Game Sounds
          </p>
          <div className="space-y-2.5">
            {SOUND_OPTIONS.map((opt) => {
              const isSelected = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelect(opt.id)}
                  className={`cm-btn w-full flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer ${
                    isSelected
                      ? opt.accent
                      : "cm-glass-inset hover:border-[#F3EBDD]/22 text-[#F3EBDD]"
                  }`}
                >
                  <span className="text-lg shrink-0">{opt.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold">{opt.label}</div>
                    <div className="text-xs text-[#B8AD9D]">{opt.desc}</div>
                  </div>
                  <span
                    className={`w-4 h-4 rounded-full border-2 shrink-0 ${
                      isSelected ? opt.dot : "border-[#B8AD9D]/45 bg-transparent"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
