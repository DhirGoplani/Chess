import { useEffect, useState } from "react";
import { toastManager } from "../utils/toast";
import { IconCheck, IconX } from "./Icons";

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const unsubscribe = toastManager.subscribe((newToast) => {
      setToasts((prev) => [...prev, newToast]);

      if (newToast.duration > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
        }, newToast.duration);
      }
    });

    return () => unsubscribe();
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        let style = "border-[#F3EBDD]/16 text-[#F3EBDD]";
        let badge = "bg-[#241D17]/70 text-[#B8AD9D]";
        let symbol = "ℹ";

        if (toast.type === "success") {
          style = "border-[#84966A]/60 text-[#F3EBDD]";
          badge = "bg-[#84966A]/22 text-[#A6B58A]";
          symbol = <IconCheck size={14} />;
        } else if (toast.type === "error") {
          style = "border-[#C95B53]/60 text-[#F3EBDD]";
          badge = "bg-[#C95B53]/20 text-[#E8968F]";
          symbol = <IconX size={14} />;
        } else if (toast.type === "game") {
          style = "border-[#C5A46D]/60 text-[#F3EBDD]";
          badge = "bg-[#C5A46D]/20 text-[#C5A46D]";
          symbol = "♞";
        }

        return (
          <div
            key={toast.id}
            onClick={() => removeToast(toast.id)}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl cm-glass-modal border ${style} text-xs font-medium cursor-pointer hover:border-[#F3EBDD]/28 transition-colors animate-[slideDown_0.22s_cubic-bezier(0.22,1,0.36,1)_both]`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 font-bold ${badge}`}>
                {symbol}
              </span>
              <span className="truncate">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeToast(toast.id);
              }}
              aria-label="Dismiss notification"
              className="text-[#B8AD9D] hover:text-[#F3EBDD] p-1 shrink-0 cursor-pointer"
            >
              <IconX size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
