import { useState } from "react";
import { Link } from "react-router";

import { apiRequest } from "@/lib/api";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#C9DFEF] p-4">
      <div className="w-full max-w-md border border-[#B8C4CC] bg-[#F8F7C9] shadow-lg">
        <div className="bg-[#2454D7] px-4 py-2.5 text-sm font-semibold text-white">
          Sudo Timetable — Password Recovery
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 p-4 text-xs">
          <p className="text-[#4B5563]">
            Enter your registered email address. If an account exists, a single-use password reset
            link will be generated.
          </p>
          <div>
            <label className="mb-1 block font-medium text-[#111827]">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@school.edu"
              className="w-full border border-[#B8C4CC] bg-white px-2.5 py-2 text-xs"
            />
          </div>
          {message && (
            <div className="border border-green-400 bg-green-50 p-2 text-green-800">{message}</div>
          )}
          {error && (
            <div className="border border-red-400 bg-red-50 p-2 text-red-700">{error}</div>
          )}
          <div className="flex items-center justify-between pt-1">
            <Link to="/login" className="text-[#2454D7] hover:underline">
              Back to Login
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="bg-[#2454D7] px-4 py-1.5 font-semibold text-white disabled:opacity-50"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
