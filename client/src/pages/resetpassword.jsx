import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { getApiUrl } from "../utils/apiUrl";
import Logo from "../components/Logo";
import { IconEye, IconEyeOff, IconAlert, IconCheck } from "../components/Icons";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/auth/resetpassword`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || data.error || "Invalid or expired reset link.");
      } else {
        setSuccess(true);
        setTimeout(() => navigate("/"), 2000);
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
            Set new password
          </h1>
          <p className="text-sm text-[#B8AD9D]">
            {success ? "Your password has been updated" : "Choose a strong new password"}
          </p>
        </div>

        {success ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl bg-[#84966A]/18 border border-[#84966A]/45 p-4 text-xs text-[#F3EBDD]"
          >
            <IconCheck size={16} className="text-[#A6B58A] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#A6B58A] mb-1">Password updated</p>
              <p className="text-[#F3EBDD]">Redirecting you to sign in…</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-[#F3EBDD] mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="At least 6 characters"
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
            </div>

            <div>
              <label htmlFor="confirm" className="block text-xs font-semibold text-[#F3EBDD] mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="confirm"
                  name="confirm"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Repeat your password"
                  className="cm-input pl-3.5 pr-11"
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  aria-pressed={showConfirm}
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#B8AD9D] hover:text-[#F3EBDD] hover:bg-[#F3EBDD]/10 transition-colors cursor-pointer"
                >
                  {showConfirm ? <IconEyeOff size={16} /> : <IconEye size={16} />}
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
              className="cm-btn w-full min-h-[46px] rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              {loading ? "Updating…" : "Set New Password"}
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-[#F3EBDD]/12 text-center">
          <Link to="/" className="text-xs font-semibold text-[#C5A46D] hover:text-[#F3EBDD] transition-colors">
            ← Back to Sign In
          </Link>
        </div>
      </main>
    </div>
  );
}
