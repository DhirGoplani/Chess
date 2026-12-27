import { GoogleOAuthProvider, GoogleLogin } from "@react-oauth/google";
import { useNavigate } from "react-router-dom";
import { getApiUrl } from "../utils/apiUrl";
import { connectSocket } from "../socket/socket";

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

// Used by both pages: the server creates the account if it does not exist yet.
export default function GoogleButton({ text, onError }) {
  const navigate = useNavigate();
  if (!clientId) return null;

  const handleSuccess = async ({ credential }) => {
    onError("");
    try {
      const res = await fetch(`${getApiUrl()}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ credential }),
      });
      const data = await res.json();
      if (!res.ok) return onError(data.message || "Google sign-in failed");
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      connectSocket();
      navigate("/home");
    } catch {
      onError("Unable to reach the server. Please try again.");
    }
  };

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3 mb-5 text-xs text-[#B8AD9D]">
        <span className="h-px flex-1 bg-[#F3EBDD]/12" />
        or
        <span className="h-px flex-1 bg-[#F3EBDD]/12" />
      </div>
      <div className="flex justify-center">
        <GoogleOAuthProvider clientId={clientId}>
          <GoogleLogin
            text={text}
            theme="filled_black"
            size="large"
            onSuccess={handleSuccess}
            onError={() => onError("Google sign-in failed")}
          />
        </GoogleOAuthProvider>
      </div>
    </div>
  );
}