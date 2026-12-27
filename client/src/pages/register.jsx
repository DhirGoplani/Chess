import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getApiUrl } from "../utils/apiUrl";
import { connectSocket } from "../socket/socket";
import Logo from "../components/Logo";
import GoogleButton from "../components/GoogleButton";
import { IconEye, IconEyeOff, IconAlert, IconCheck } from "../components/Icons";

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: "", bar: "" };
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const labels = ["Weak", "Fair", "Good", "Strong"];
  const bars = ["bg-[#C95B53]", "bg-[#C5A46D]", "bg-[#A6B58A]", "bg-[#84966A]"];
  return {
    score,
    label: labels[Math.max(0, score - 1)],
    bar: bars[Math.max(0, score - 1)],
  };
}

export default function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (cleanUsername.length < 3 || !/^[a-z0-9_.]+$/.test(cleanUsername)) {
      setError("Username must be at least 3 characters (letters, numbers, _ or . only).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Registration failed");
      } else {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        connectSocket();
        setSuccess(true);
        setTimeout(() => navigate("/home"), 600);
      }
    } catch {
      setError("Network error. Please try again.");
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
        <div className="text-center mb-6">
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[#F3EBDD] mb-1.5">
            Create your account
          </h1>
          <p className="text-sm text-[#B8AD9D]">Start playing ranked matches and challenge AI</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="name" className="block text-xs font-semibold text-[#F3EBDD] mb-1.5">
                Full Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Alex Mercer"
                className="cm-input px-3.5"
                required
                minLength={2}
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="username" className="block text-xs font-semibold text-[#F3EBDD] mb-1.5">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="username-hint"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""));
                  if (error) setError("");
                }}
                placeholder="grandmaster99"
                className="cm-input px-3.5"
                required
                minLength={3}
                disabled={loading}
              />
            </div>
          </div>
          <p id="username-hint" className="text-[11px] text-[#B8AD9D] -mt-2">
            Username uses 3–30 lowercase letters, numbers, underscores, or periods.
          </p>

          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-[#F3EBDD] mb-1.5">
              Email Address
            </label>
            <input
              id="email"
              name="email"
              type="text"
              inputMode="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value.toLowerCase());
                if (error) setError("");
              }}
              placeholder="player@example.com"
              className="cm-input px-3.5"
              required
              disabled={loading}
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-[#F3EBDD] mb-1">
              Password
            </label>
            <p id="pw-hint" className="text-[11px] text-[#B8AD9D] mb-1.5">
              Minimum 6 characters. Mix uppercase, numbers, and symbols for stronger security.
            </p>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                aria-describedby="pw-hint"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Create a password"
                className="cm-input pl-3.5 pr-11"
                required
                minLength={6}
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

            {password.length > 0 && (
              <div className="mt-2 flex items-center gap-2.5">
                <div className="flex-1 h-1.5 rounded-full cm-glass-inset overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strength.bar}`}
                    style={{ width: `${(strength.score / 4) * 100}%` }}
                  />
                </div>
                <span className="text-[11px] font-semibold text-[#B8AD9D]">{strength.label}</span>
              </div>
            )}
          </div>

          {success && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl bg-[#84966A]/18 border border-[#84966A]/45 px-3.5 py-2.5 text-xs font-medium text-[#A6B58A]"
            >
              <IconCheck size={15} className="text-[#A6B58A] shrink-0" />
              <span>Account created! Entering ChessMate…</span>
            </div>
          )}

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
            disabled={loading || success}
            className="cm-btn w-full min-h-[46px] rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
          >
            {loading ? "Creating account…" : "Create Account"}
          </button>
        </form>

        <GoogleButton text="signup_with" onError={setError} />

        <div className="mt-6 pt-5 border-t border-[#F3EBDD]/12 text-center">
          <p className="text-xs text-[#B8AD9D]">
            Already have an account?{" "}
            <Link to="/" className="font-semibold text-[#C5A46D] hover:text-[#F3EBDD] transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}