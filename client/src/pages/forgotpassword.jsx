import { useState } from "react";
import { Link } from "react-router-dom";
import { getApiUrl } from "../utils/apiUrl";
import Logo from "../components/Logo";
import { IconAlert, IconCheck } from "../components/Icons";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/auth/forgotpassword`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || data.error || "Something went wrong.");
      } else {
        setSent(true);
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
            Reset password
          </h1>
          <p className="text-sm text-[#B8AD9D]">
            {sent ? "Check your inbox for the reset link" : "Enter your email to receive a reset link"}
          </p>
        </div>

        {sent ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl bg-[#84966A]/18 border border-[#84966A]/45 p-4 text-xs text-[#F3EBDD] leading-relaxed"
          >
            <IconCheck size={16} className="text-[#A6B58A] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#A6B58A] mb-1">Reset link sent</p>
              <p className="text-[#F3EBDD]">
                We sent a password reset link to <strong className="text-white">{email}</strong>. It expires in 15 minutes.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[#F3EBDD] mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError("");
                }}
                placeholder="player@example.com"
                className="cm-input px-3.5"
                required
                disabled={loading}
              />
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
              {loading ? "Sending…" : "Send Reset Link"}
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
