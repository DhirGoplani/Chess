import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import ChallengeModal from "../components/ChallengeModal";
import ConfirmModal from "../components/ConfirmModal";
import { connectSocket } from "../socket/socket";
import { getApiUrl } from "../utils/apiUrl";
import { showToast } from "../utils/toast";
import {
  IconUsers,
  IconUserPlus,
  IconSwords,
  IconTrash,
  IconCheck,
  IconX,
  IconSearch,
  IconRefresh,
} from "../components/Icons";

export default function Friends() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("friends");
  const [friendsData, setFriendsData] = useState({ friends: [], incoming: [], outgoing: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [requestSentIds, setRequestSentIds] = useState(new Set());

  const [challengingFriend, setChallengingFriend] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(null);

  const token = localStorage.getItem("token");

  const fetchFriends = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) setLoading(true);
      setError("");
      try {
        const res = await fetch(`${getApiUrl()}/api/friends/list`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "include",
        });
        const data = await res.json();
        if (res.ok) {
          setFriendsData(data);
          sessionStorage.setItem("cached_friends", JSON.stringify(data));
        } else if (!silent) {
          setError(data.message || "Failed to load friends");
        }
      } catch {
        if (!silent) setError("Network error fetching friends");
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }
    fetchFriends();

    const socket = connectSocket();
    if (!socket) return;

    const onStatusChange = ({ userId, isOnline }) => {
      const targetId = Number(userId);
      setFriendsData((prev) => ({
        ...prev,
        friends: prev.friends.map((f) =>
          Number(f.id) === targetId ? { ...f, isOnline } : f
        ),
      }));
    };

    const onConnect = () => fetchFriends(true);
    const onChallengeFailed = () => fetchFriends(true);
    const onVisibility = () => {
      if (!document.hidden) {
        connectSocket();
        fetchFriends(true);
      }
    };

    socket.on("friendStatusChanged", onStatusChange);
    socket.on("connect", onConnect);
    socket.on("challengeFailed", onChallengeFailed);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      socket.off("friendStatusChanged", onStatusChange);
      socket.off("connect", onConnect);
      socket.off("challengeFailed", onChallengeFailed);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [token, navigate, fetchFriends]);

  const performSearch = useCallback(
    async (query) => {
      if (!query || query.length < 2) return;
      setSearchLoading(true);
      try {
        const res = await fetch(
          `${getApiUrl()}/api/friends/search?username=${encodeURIComponent(query)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            credentials: "include",
          }
        );
        const data = await res.json();
        if (res.ok) setSearchResults(data.users || []);
      } catch {
        // ignore
      } finally {
        setSearchLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (activeTab !== "add" || searchQuery.trim().length < 2) {
      if (searchQuery.trim().length === 0) setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => performSearch(searchQuery.trim()), 280);
    return () => clearTimeout(timer);
  }, [searchQuery, activeTab, performSearch]);

  const handleSendRequest = async (receiverId) => {
    try {
      const res = await fetch(`${getApiUrl()}/api/friends/request`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({ receiverId }),
      });
      const data = await res.json();
      if (res.ok) {
        setRequestSentIds((prev) => new Set([...prev, receiverId]));
        showToast("Friend request sent!", "success");
        fetchFriends(true);
      } else {
        showToast(data.message || "Could not send request", "error");
      }
    } catch {
      showToast("Network error sending request", "error");
    }
  };

  const handleRespondRequest = async (requestId, accept) => {
    try {
      const res = await fetch(`${getApiUrl()}/api/friends/respond`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({ requestId, accept }),
      });
      if (res.ok) {
        showToast(accept ? "Friend request accepted!" : "Request declined", accept ? "success" : "info");
        fetchFriends(true);
      }
    } catch {
      showToast("Failed to respond to request", "error");
    }
  };

  const handleRemoveFriendConfirm = async () => {
    if (!confirmRemove) return;
    const { id, username } = confirmRemove;
    setConfirmRemove(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/friends/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
      if (res.ok) {
        showToast(`Removed ${username} from friends`, "info");
        fetchFriends(true);
      }
    } catch {
      showToast("Failed to remove friend", "error");
    }
  };

  const handleSendChallenge = ({ friendId, format, timeControl }) => {
    const socket = connectSocket();
    if (!socket) return;
    if (!socket.connected) {
      showToast("Connecting to server… please retry in a moment.", "info");
      return;
    }
    socket.emit("challengeFriend", { friendId: Number(friendId), format, timeControl });
    setChallengingFriend(null);
  };

  const pendingCount = friendsData.incoming.length;

  return (
    <div className="min-h-screen bg-transparent text-[#F3EBDD] flex flex-col">
      <Navbar />

      <main className="cm-page-enter w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[#F3EBDD]">
              Friends & Challenges
            </h1>
            <p className="text-xs text-[#B8AD9D] mt-1">
              Connect with players and challenge online friends to live matches
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchFriends()}
            className="cm-btn self-start sm:self-auto px-3.5 py-2 rounded-xl cm-glass-card hover:border-[#F3EBDD]/24 text-xs font-semibold text-[#F3EBDD] flex items-center gap-2 cursor-pointer"
          >
            <IconRefresh size={14} /> Refresh
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 border-b border-[#F3EBDD]/12 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("friends")}
            className={`cm-btn font-heading px-3 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 sm:gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === "friends"
                ? "bg-[#84966A]/22 border border-[#84966A]/55 text-[#F3EBDD]"
                : "text-[#B8AD9D] hover:text-[#F3EBDD] border border-transparent"
            }`}
          >
            <IconUsers size={15} className={activeTab === "friends" ? "text-[#A6B58A]" : ""} /> Friends ({friendsData.friends.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("requests")}
            className={`cm-btn font-heading px-3 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 sm:gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === "requests"
                ? "bg-[#84966A]/22 border border-[#84966A]/55 text-[#F3EBDD]"
                : "text-[#B8AD9D] hover:text-[#F3EBDD] border border-transparent"
            }`}
          >
            <span>Requests</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#C5A46D] text-[#241D17] text-[10px] font-extrabold">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("add")}
            className={`cm-btn font-heading px-3 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 sm:gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === "add"
                ? "bg-[#84966A]/22 border border-[#84966A]/55 text-[#F3EBDD]"
                : "text-[#B8AD9D] hover:text-[#F3EBDD] border border-transparent"
            }`}
          >
            <IconUserPlus size={15} className={activeTab === "add" ? "text-[#A6B58A]" : ""} /> Find Players
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-xs text-[#B8AD9D]">Loading friends…</div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-[#C95B53]/15 border border-[#C95B53]/40 text-[#E8968F] text-xs text-center">
            {error}
          </div>
        ) : (
          <>
            {/* Friends Grid */}
            {activeTab === "friends" && (
              <div>
                {friendsData.friends.length === 0 ? (
                  <div className="rounded-2xl cm-glass-primary p-12 text-center space-y-3">
                    <div className="w-12 h-12 rounded-xl cm-glass-inset text-[#C5A46D] flex items-center justify-center mx-auto">
                      <IconUsers size={22} />
                    </div>
                    <h2 className="font-heading text-lg font-bold text-[#F3EBDD]">No friends yet</h2>
                    <p className="text-xs text-[#B8AD9D]">
                      Search by username to add friends and challenge them directly.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("add")}
                      className="cm-btn mt-2 px-5 py-2.5 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs cursor-pointer"
                    >
                      Find Players →
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {friendsData.friends.map((friend) => (
                      <div
                        key={friend.id}
                        className="p-4 rounded-2xl cm-glass-card cm-glass-card-interactive flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl cm-glass-inset border-[#C5A46D]/40 flex items-center justify-center font-editorial font-bold text-sm text-[#F3EBDD] shrink-0">
                            {(friend.username?.[0] || "P").toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#F3EBDD] truncate">
                              {friend.username}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  friend.isOnline ? "bg-[#84966A]" : "bg-[#8C8273]"
                                }`}
                              />
                              <span className={friend.isOnline ? "text-[#A6B58A] font-semibold" : "text-[#B8AD9D]"}>
                                {friend.isOnline ? "Online" : "Offline"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {friend.isOnline && (
                            <button
                              type="button"
                              onClick={() => setChallengingFriend(friend)}
                              className="cm-btn px-3 py-2 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <IconSwords size={13} /> Play
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmRemove(friend)}
                            aria-label={`Remove ${friend.username}`}
                            title="Remove Friend"
                            className="cm-btn p-2 rounded-xl bg-[#C95B53]/14 text-[#E8968F] hover:bg-[#C95B53]/24 cursor-pointer"
                          >
                            <IconTrash size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Requests Tab */}
            {activeTab === "requests" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[#B8AD9D] mb-3">
                    Incoming ({friendsData.incoming.length})
                  </h2>
                  {friendsData.incoming.length === 0 ? (
                    <div className="p-5 rounded-2xl cm-glass-card text-xs text-[#B8AD9D]">
                      No incoming friend requests.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {friendsData.incoming.map((req) => (
                        <div
                          key={req.request_id}
                          className="p-4 rounded-2xl cm-glass-card flex items-center justify-between gap-3"
                        >
                          <span className="text-sm font-bold text-[#F3EBDD]">{req.username}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRespondRequest(req.request_id, true)}
                              className="cm-btn px-3 py-1.5 rounded-lg bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <IconCheck size={13} /> Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespondRequest(req.request_id, false)}
                              className="cm-btn px-3 py-1.5 rounded-lg bg-[#C95B53]/15 border border-[#C95B53]/40 text-[#E8968F] font-semibold text-xs flex items-center gap-1 hover:bg-[#C95B53]/25 cursor-pointer"
                            >
                              <IconX size={13} /> Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[#B8AD9D] mb-3">
                    Outgoing Pending ({friendsData.outgoing.length})
                  </h2>
                  {friendsData.outgoing.length === 0 ? (
                    <div className="p-5 rounded-2xl cm-glass-card text-xs text-[#B8AD9D]">
                      No outgoing requests.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {friendsData.outgoing.map((req) => (
                        <div
                          key={req.request_id}
                          className="p-4 rounded-2xl cm-glass-card flex items-center justify-between gap-3"
                        >
                          <span className="text-sm font-bold text-[#F3EBDD]">{req.username}</span>
                          <span className="px-2.5 py-1 rounded-full bg-[#C5A46D]/16 border border-[#C5A46D]/40 text-[#C5A46D] text-[11px] font-semibold">
                            Pending
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Find Players Tab */}
            {activeTab === "add" && (
              <div className="max-w-xl space-y-5">
                <search>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      performSearch(searchQuery.trim());
                    }}
                    className="flex gap-2.5"
                  >
                    <div className="relative flex-1">
                      <IconSearch
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B8AD9D] pointer-events-none"
                      />
                      <input
                        type="search"
                        aria-label="Search player by username"
                        placeholder="Search by username (min. 2 characters)…"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="cm-input pl-10 pr-3.5"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={searchLoading}
                      className="cm-btn px-5 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      {searchLoading ? "Searching…" : "Search"}
                    </button>
                  </form>
                </search>

                {searchResults.length > 0 && (
                  <div className="space-y-2.5">
                    {searchResults.map((u) => {
                      const isFriend = friendsData.friends.some((f) => f.id === u.id);
                      const isOut = friendsData.outgoing.some((o) => o.receiver_id === u.id);
                      const isIn = friendsData.incoming.some((i) => i.sender_id === u.id);
                      const justSent = requestSentIds.has(u.id);

                      return (
                        <div
                          key={u.id}
                          className="p-4 rounded-2xl cm-glass-card flex items-center justify-between gap-3"
                        >
                          <span className="text-sm font-bold text-[#F3EBDD]">{u.username}</span>
                          <div>
                            {isFriend ? (
                              <span className="text-xs font-semibold text-[#A6B58A]">Friends ✓</span>
                            ) : isOut || justSent ? (
                              <span className="px-2.5 py-1 rounded-full bg-[#C5A46D]/16 border border-[#C5A46D]/40 text-[#C5A46D] text-[11px] font-semibold">
                                Requested
                              </span>
                            ) : isIn ? (
                              <span className="text-xs font-semibold text-[#A6B58A]">
                                Sent you a request
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSendRequest(u.id)}
                                className="cm-btn px-3.5 py-2 rounded-xl bg-[#84966A]/20 border border-[#84966A]/50 text-[#F3EBDD] text-xs font-bold hover:bg-[#84966A]/32 cursor-pointer"
                              >
                                + Add Friend
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {searchResults.length === 0 && searchQuery.trim().length >= 2 && !searchLoading && (
                  <div className="p-6 rounded-2xl cm-glass-card text-center text-xs text-[#B8AD9D]">
                    No players found matching "{searchQuery}".
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      <ChallengeModal
        friend={challengingFriend}
        onClose={() => setChallengingFriend(null)}
        onSendChallenge={handleSendChallenge}
      />

      <ConfirmModal
        isOpen={!!confirmRemove}
        title="Remove Friend?"
        message={
          confirmRemove
            ? `Remove ${confirmRemove.username} from your friends list?`
            : ""
        }
        confirmText="Remove"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={handleRemoveFriendConfirm}
        onCancel={() => setConfirmRemove(null)}
      />
    </div>
  );
}
