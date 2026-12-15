import { useNavigate } from "react-router-dom";
import Modal from "./Modal";
import { IconUsers, IconX } from "./Icons";

export default function FriendsModal({ isOpen, onClose }) {
  const navigate = useNavigate();

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId="friends-modal-title" maxWidthClass="max-w-sm">
      <div className="p-6 text-center space-y-4">
        <div className="flex items-center justify-between">
          <h1 id="friends-modal-title" className="font-heading text-base font-bold text-[#F3EBDD] flex items-center gap-2">
            <IconUsers size={16} className="text-[#C5A46D]" /> Friends
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/10 transition-colors cursor-pointer"
          >
            <IconX size={16} />
          </button>
        </div>
        <p className="text-xs text-[#B8AD9D]">
          Manage friend requests, search players, and send live challenges in the Friends hub.
        </p>
        <button
          type="button"
          onClick={() => {
            onClose();
            navigate("/friends");
          }}
          className="cm-btn w-full py-2.5 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs cursor-pointer"
        >
          Open Friends Hub →
        </button>
      </div>
    </Modal>
  );
}
