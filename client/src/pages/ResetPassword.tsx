import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { apiRequest } from "@/lib/api";

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Missing reset token. Please request a new reset link.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ token, newPassword: password }),
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#C9DFEF] p-4">
      <div className="w-full max-w-md border border-[#B8C4CC] bg-[#F8F7C9] shadow-lg">
        <div className="bg-[#2454D7] px-4 py-2.5 text-sm font-semibold text-white">
          Sudo Timetable — Set New Password
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 p-4 text-xs">
          <div>
            <label className="mb-1 block font-medium text-[#111827]">New Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#B8C4CC] bg-white px-2.5 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#111827]">Confirm Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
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
              disabled={loading || Boolean(message)}
              className="bg-[#2454D7] px-4 py-1.5 font-semibold text-white disabled:opacity-50"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
