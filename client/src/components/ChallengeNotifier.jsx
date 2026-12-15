import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { connectSocket } from "../socket/socket";
import { showToast } from "../utils/toast";
import Modal from "./Modal";
import { IconSwords, IconCheck, IconX } from "./Icons";

export default function ChallengeNotifier() {
  const navigate = useNavigate();
  const location = useLocation();
  const [incomingChallenge, setIncomingChallenge] = useState(null);
  const [outgoingChallenge, setOutgoingChallenge] = useState(null);

  const incomingRef = useRef(null);
  const outgoingRef = useRef(null);

  useEffect(() => {
    incomingRef.current = incomingChallenge;
    outgoingRef.current = outgoingChallenge;
  }, [incomingChallenge, outgoingChallenge]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const socket = connectSocket();
    if (!socket) return;

    const handleChallengeReceived = ({ challengeId, from, format, timeControl }) => {
      setIncomingChallenge({ challengeId, from, format, timeControl });
    };

    const handleChallengeSent = ({ challengeId, targetId }) => {
      setOutgoingChallenge({ challengeId, targetId });
      showToast("Challenge sent!", "game");
    };

    const handleChallengeDeclined = ({ by }) => {
      setOutgoingChallenge(null);
      showToast(`${by} declined your challenge.`, "info");
    };

    const handleChallengeCancelled = ({ challengeId }) => {
      if (incomingRef.current?.challengeId === challengeId) {
        setIncomingChallenge(null);
        showToast("Challenge was cancelled.", "info");
      }
    };

    const handleChallengeExpired = ({ challengeId }) => {
      if (incomingRef.current?.challengeId === challengeId) {
        setIncomingChallenge(null);
        showToast("Challenge expired.", "info");
      }
      if (outgoingRef.current?.challengeId === challengeId) {
        setOutgoingChallenge(null);
        showToast("Challenge timed out. Opponent did not respond.", "info");
      }
    };

    const handleChallengeFailed = ({ message }) => {
      setOutgoingChallenge(null);
      showToast(message || "Failed to send challenge.", "error");
    };

    const handleGameStart = ({ gameId, color, format, timeControl, opponent }) => {
      setIncomingChallenge(null);
      setOutgoingChallenge(null);
      localStorage.setItem("gameInfo", JSON.stringify({ gameId, color, format, timeControl, opponent }));
      navigate(`/game/${gameId}`);
    };

    socket.on("challengeReceived", handleChallengeReceived);
    socket.on("challengeSent", handleChallengeSent);
    socket.on("challengeDeclined", handleChallengeDeclined);
    socket.on("challengeCancelled", handleChallengeCancelled);
    socket.on("challengeExpired", handleChallengeExpired);
    socket.on("challengeFailed", handleChallengeFailed);
    socket.on("gameStart", handleGameStart);

    return () => {
      socket.off("challengeReceived", handleChallengeReceived);
      socket.off("challengeSent", handleChallengeSent);
      socket.off("challengeDeclined", handleChallengeDeclined);
      socket.off("challengeCancelled", handleChallengeCancelled);
      socket.off("challengeExpired", handleChallengeExpired);
      socket.off("challengeFailed", handleChallengeFailed);
      socket.off("gameStart", handleGameStart);
    };
  }, [navigate, location.pathname]);

  const handleRespond = (accept) => {
    if (!incomingChallenge) return;
    const socket = connectSocket();
    socket?.emit("respondChallenge", {
      challengeId: incomingChallenge.challengeId,
      accept,
    });
    setIncomingChallenge(null);
  };

  const handleCancelOutgoing = () => {
    if (!outgoingChallenge) return;
    const socket = connectSocket();
    socket?.emit("cancelChallenge", {
      challengeId: outgoingChallenge.challengeId,
    });
    setOutgoingChallenge(null);
  };

  return (
    <>
      <Modal
        isOpen={!!incomingChallenge}
        onClose={() => handleRespond(false)}
        titleId="incoming-challenge-title"
        lightDismiss={false}
        maxWidthClass="max-w-sm"
      >
        {incomingChallenge && (
          <div className="p-6 text-center">
            <div className="w-12 h-12 rounded-xl cm-glass-inset border-[#C5A46D]/40 text-[#C5A46D] flex items-center justify-center mx-auto mb-3.5">
              <IconSwords size={22} />
            </div>
            <h1 id="incoming-challenge-title" className="font-heading text-lg font-bold text-[#F3EBDD] mb-1">
              Incoming Challenge
            </h1>
            <p className="text-xs text-[#B8AD9D] mb-4">
              <strong className="text-[#F3EBDD]">{incomingChallenge.from.username}</strong> challenged you to a match
            </p>

            <div className="cm-glass-inset rounded-xl p-3.5 mb-5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#B8AD9D]">Format</span>
                <span className="font-bold text-[#A6B58A] capitalize">{incomingChallenge.format}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#B8AD9D]">Time Control</span>
                <span className="font-bold text-[#F3EBDD] font-mono-num">
                  {Math.round(incomingChallenge.timeControl / 60000)} min
                </span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => handleRespond(false)}
                className="cm-btn flex-1 py-2.5 px-3 rounded-xl bg-[#C95B53]/14 border border-[#C95B53]/40 text-[#E8968F] text-xs font-semibold hover:bg-[#C95B53]/24 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <IconX size={14} /> Decline
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => handleRespond(true)}
                className="cm-btn flex-1 py-2.5 px-3 rounded-xl bg-[#84966A] text-[#241D17] text-xs font-bold hover:bg-[#A6B58A] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <IconCheck size={14} /> Accept
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!outgoingChallenge}
        onClose={handleCancelOutgoing}
        titleId="outgoing-challenge-title"
        lightDismiss={false}
        maxWidthClass="max-w-xs"
      >
        {outgoingChallenge && (
          <div className="p-6 text-center">
            <div className="w-12 h-12 rounded-xl cm-glass-inset border-[#C5A46D]/40 text-[#C5A46D] flex items-center justify-center mx-auto mb-3.5">
              <span className="text-xl animate-spin" style={{ animationDuration: "2s" }}>♞</span>
            </div>
            <h1 id="outgoing-challenge-title" className="font-heading text-base font-bold text-[#F3EBDD] mb-1">
              Challenge Sent
            </h1>
            <p className="text-xs text-[#B8AD9D] mb-5">Waiting for opponent to accept…</p>
            <button
              type="button"
              onClick={handleCancelOutgoing}
              className="cm-btn w-full py-2.5 rounded-xl cm-glass-inset text-[#F3EBDD] text-xs font-semibold hover:border-[#F3EBDD]/25 cursor-pointer"
            >
              Cancel Challenge
            </button>
          </div>
        )}
      </Modal>
    </>
  );
}
