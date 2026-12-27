import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getApiUrl } from "../utils/apiUrl";
import { connectSocket } from "../socket/socket";
import Logo from "../components/Logo";
import GoogleButton from "../components/googlebutton";
import { IconEye, IconEyeOff, IconAlert } from "../components/Icons";

export default function Login() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const isEmail = identifier.includes("@");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!identifier.trim() || !password) {
      setError("Please enter your email or username and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(
          isEmail
            ? { email: identifier.trim(), password }
            : { username: identifier.trim(), password }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Invalid credentials");
      } else {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        connectSocket();
        navigate("/home");
      }
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-transparent text-[#F3EBDD] px-4 py-8">
      <div className="mb-6">
        <Logo size={40} />
      </div>

      <main className="cm-page-enter w-full max-w-md rounded-2xl cm-glass-primary p-6 sm:p-8">
        <div className="text-center mb-7">
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[#F3EBDD] mb-1.5">
            Welcome back
          </h1>
          <p className="text-sm text-[#B8AD9D]">Sign in to continue playing on ChessMate</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="identifier" className="block text-xs font-semibold text-[#F3EBDD] mb-1.5">
              Email or Username
            </label>
            <input
              id="identifier"
              name="identifier"
              type={isEmail ? "email" : "text"}
              autoComplete={isEmail ? "email" : "username"}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (error) setError("");
              }}
              placeholder="Email or username"
              className="cm-input px-3.5"
              required
              disabled={loading}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="text-xs font-semibold text-[#F3EBDD]">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-[#C5A46D] hover:text-[#F3EBDD] transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Enter your password"
                className="cm-input pl-3.5 pr-11"
                required
                disabled={loading}
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/10 transition-colors cursor-pointer"
              >
                {showPassword ? <IconEyeOff size={16} /> : <IconEye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl bg-[#C95B53]/15 border border-[#C95B53]/40 px-3.5 py-2.5 text-xs font-medium text-[#E8968F]"
            >
              <IconAlert size={15} className="text-[#C95B53] shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="cm-btn w-full min-h-[46px] rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <GoogleButton text="signin_with" onError={setError} />

        <div className="mt-6 pt-5 border-t border-[#F3EBDD]/12 text-center">
          <p className="text-xs text-[#B8AD9D]">
            Don't have an account?{" "}
            <Link to="/register" className="font-semibold text-[#C5A46D] hover:text-[#F3EBDD] transition-colors">
              Create one
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}