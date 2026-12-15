import Modal from "./Modal";
import { IconAlert } from "./Icons";

export default function ConfirmModal({
  isOpen,
  title = "Confirm Action",
  message = "Are you sure you want to proceed?",
  confirmText = "Confirm",
  cancelText = "Cancel",
  onConfirm,
  onCancel,
  isDanger = false,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      titleId="confirm-modal-title"
      lightDismiss={!isDanger}
      maxWidthClass="max-w-sm"
    >
      <div className="p-6 text-center">
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 border ${
            isDanger
              ? "bg-[#C95B53]/15 border-[#C95B53]/40 text-[#E8968F]"
              : "bg-[#84966A]/18 border-[#84966A]/45 text-[#A6B58A]"
          }`}
        >
          {isDanger ? <IconAlert size={22} /> : <span className="text-xl">♟</span>}
        </div>
        <h1 id="confirm-modal-title" className="font-heading text-lg font-bold text-[#F3EBDD] mb-1.5">
          {title}
        </h1>
        <p className="text-xs text-[#B8AD9D] mb-6 leading-relaxed">{message}</p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="cm-btn flex-1 py-2.5 px-4 rounded-xl cm-glass-inset text-[#F3EBDD] text-xs font-semibold hover:border-[#F3EBDD]/25 cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`cm-btn flex-1 py-2.5 px-4 rounded-xl text-xs font-bold cursor-pointer ${
              isDanger
                ? "bg-[#C95B53] text-[#F3EBDD] hover:bg-[#B84F47]"
                : "bg-[#84966A] text-[#241D17] hover:bg-[#A6B58A]"
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
}
