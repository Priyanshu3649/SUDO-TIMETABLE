import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Mail, Pencil, Shield, SlidersHorizontal, UserCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { apiRequest } from "@/lib/api";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { changePasswordRequest, updateProfileRequest } from "@/features/auth/auth-api";
import type { AuthUser } from "@/features/auth/auth-types";
import { useAuth } from "@/features/auth/auth-context";
import { useCurrentUser } from "@/features/auth/auth-hooks";
import { useSchool } from "@/features/schools/school-context";
import { formatWorkspaceRole } from "@/features/schools/workspace-role";

export const ProfilePage = () => {
  const auth = useAuth();
  const currentUser = useCurrentUser();
  const { activeWorkspaceRole } = useSchool();
  const user = currentUser.data ?? auth.user;

  return (
    <div className="space-y-4">
      <div
        className="border border-[#1E3A5F] px-4 py-2.5 text-white"
        style={{ backgroundColor: "var(--ui-accent, #1E3A5F)" }}
      >
        <h1 className="text-sm font-bold uppercase tracking-wider">Account Profile &amp; Preferences</h1>
        <p className="text-xs text-blue-100">
          Identity, role, 2-factor authentication, and personal workspace customization.
        </p>
      </div>

      <Card className="rounded-sm border-[#B8C4CC] bg-white shadow-none">
        <CardHeader className="border-b border-[#D9D9D9] bg-[#EAF4F6] py-3">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-sm border border-[#B8C4CC] bg-[#1E3A5F] text-white">
              <UserCircle aria-hidden="true" size={26} />
            </span>
            <div className="min-w-0">
              {currentUser.isLoading && !user ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-52" />
                </div>
              ) : (
                <>
                  <CardTitle>{user?.teacher?.fullName ?? user?.email}</CardTitle>
                  <CardDescription>
                    {user?.teacher?.department ?? "Account"}
                  </CardDescription>
                </>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-sm border border-[#B8C4CC] bg-[#F9FBFD] p-3">
              <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E3A5F]">
                <Mail aria-hidden="true" size={14} />
                Email
              </div>
              <p className="truncate text-xs text-[#111827]">{user?.email}</p>
            </div>
            <div className="rounded-sm border border-[#B8C4CC] bg-[#F9FBFD] p-3">
              <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E3A5F]">
                <Shield aria-hidden="true" size={14} />
                Role
              </div>
              <p className="text-xs text-[#111827]">
                {formatWorkspaceRole(activeWorkspaceRole)}
              </p>
            </div>
            <div className="rounded-sm border border-[#B8C4CC] bg-[#F9FBFD] p-3">
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#1E3A5F]">Status</p>
              <p className="text-xs text-[#111827]">
                {user?.isActive ? "Active" : "Inactive"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {user ? (
        <EditProfileCard
          user={user}
          onSaved={() => {
            void currentUser.refetch();
          }}
        />
      ) : null}

      <WorkspacePreferencesCard />

      <ChangePasswordCard />

      <SecurityAndMfaCard />
    </div>
  );
};

function EditProfileCard({ user, onSaved }: { user: AuthUser; onSaved: () => void }) {
  const { showToast } = useToast();
  const [name, setName] = useState(user.teacher?.fullName ?? user.name ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setName(user.teacher?.fullName ?? user.name ?? "");
    setEmail(user.email ?? "");
    setPhone(user.phone ?? "");
  }, [user.email, user.name, user.phone, user.teacher?.fullName]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      showToast({ title: "Name is required", variant: "warning" });
      return;
    }
    if (!email.trim()) {
      showToast({ title: "Email is required", variant: "warning" });
      return;
    }
    setPending(true);
    try {
      await updateProfileRequest({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
      });
      showToast({ title: "Profile updated", variant: "success" });
      onSaved();
    } catch (error) {
      showToast({
        title: "Failed to update profile",
        description: error instanceof Error ? error.message : "Could not save profile changes",
        variant: "error",
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Pencil size={18} className="text-muted-foreground" />
          <CardTitle className="text-base">Edit profile</CardTitle>
        </div>
        <CardDescription>
          Update your display name, email address, and phone number.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid max-w-md gap-4" onSubmit={(e) => void submit(e)}>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="profile-name">
              Full name
            </label>
            <Input
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="profile-email">
              Email / username
            </label>
            <Input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@school.edu"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="profile-phone">
              Phone number
            </label>
            <Input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 9876543210"
            />
          </div>
          <div>
            <Button disabled={pending} type="submit">
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function WorkspacePreferencesCard() {
  const { showToast } = useToast();
  const PREFS_KEY = "sudo-timetable.user-prefs";
  const [prefs, setPrefs] = useState<{
    defaultTimetableView: string;
    gridDensity: "comfortable" | "compact";
    showTeacherCodes: boolean;
    showFreeLabel: boolean;
    showSunday: boolean;
  }>(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) return { defaultTimetableView: "/timetable-grid", gridDensity: "comfortable", showTeacherCodes: true, showFreeLabel: false, showSunday: false, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return {
      defaultTimetableView: "/timetable-grid",
      gridDensity: "comfortable",
      showTeacherCodes: true,
      showFreeLabel: false,
      showSunday: false,
    };
  });

  const savePrefs = (next: typeof prefs) => {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      showToast({ title: "Workspace preferences saved", variant: "success" });
    } catch {
      // ignore
    }
  };

  const resetHiddenColumns = () => {
    try {
      localStorage.removeItem("sudo-timetable.hidden-grid-slots");
      showToast({ title: "Hidden grid columns restored", variant: "success" });
    } catch {
      // ignore
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={18} className="text-muted-foreground" />
          <CardTitle className="text-base">Workspace &amp; Timetable Customization</CardTitle>
        </div>
        <CardDescription>
          Customize your timetable grid layout, cell display, and default views.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex items-center gap-3">
            <label className="w-40 shrink-0 text-xs font-medium text-muted-foreground" htmlFor="pref-default-tt">
              Default Timetable View
            </label>
            <select
              id="pref-default-tt"
              value={prefs.defaultTimetableView}
              onChange={(e) => savePrefs({ ...prefs, defaultTimetableView: e.target.value })}
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-xs"
            >
              <option value="/timetable-grid">Interactive Grid</option>
              <option value="/schedule">Timetable Editor</option>
            </select>
          </div>
          <div className="flex items-center gap-3">
            <label className="w-40 shrink-0 text-xs font-medium text-muted-foreground" htmlFor="pref-density">
              Grid Row Density
            </label>
            <select
              id="pref-density"
              value={prefs.gridDensity}
              onChange={(e) => savePrefs({ ...prefs, gridDensity: e.target.value as "comfortable" | "compact" })}
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-xs"
            >
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 pt-1">
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.showTeacherCodes}
              onChange={(e) => savePrefs({ ...prefs, showTeacherCodes: e.target.checked })}
            />
            Show teacher codes in grid cells
          </label>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.showFreeLabel}
              onChange={(e) => savePrefs({ ...prefs, showFreeLabel: e.target.checked })}
            />
            Show "Free" text in empty slots
          </label>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.showSunday}
              onChange={(e) => savePrefs({ ...prefs, showSunday: e.target.checked })}
            />
            Include Sunday row in grid
          </label>
        </div>

        <div className="pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={resetHiddenColumns}>
            Restore All Hidden Grid Columns
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ChangePasswordCard() {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      showToast({ title: "New password must be at least 8 characters", variant: "warning" });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({ title: "New passwords do not match", variant: "warning" });
      return;
    }
    setPending(true);
    try {
      const res = await changePasswordRequest(currentPassword, newPassword);
      showToast({ title: "Password updated", description: res.message, variant: "success" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      showToast({ title: "Password not changed", description: String(err), variant: "warning" });
    } finally {
      setPending(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound aria-hidden="true" size={18} />
          Change Password
        </CardTitle>
        <CardDescription>
          Update your account password. You will be signed out on other devices.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid max-w-md gap-3" onSubmit={submit}>
          <label className="space-y-1 text-sm font-medium">
            Current password
            <Input
              autoComplete="current-password"
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              type="password"
              value={currentPassword}
            />
          </label>
          <label className="space-y-1 text-sm font-medium">
            New password
            <Input
              autoComplete="new-password"
              minLength={8}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              type="password"
              value={newPassword}
            />
          </label>
          <label className="space-y-1 text-sm font-medium">
            Confirm new password
            <Input
              autoComplete="new-password"
              minLength={8}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </label>
          <div>
            <Button disabled={pending} type="submit">
              {pending ? "Updating..." : "Update password"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function SecurityAndMfaCard() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [mfaCode, setMfaCode] = useState("");
  const [locale, setLocale] = useState("en");
  const [otpChannel, setOtpChannel] = useState<"off" | "email" | "whatsapp">("off");

  const { data: userPrefs } = useQuery({
    queryKey: ["user-ui-prefs"],
    queryFn: () => apiRequest<{ mfaChannel?: "off" | "email" | "whatsapp" }>("/api/auth/preferences"),
  });

  useEffect(() => {
    if (userPrefs?.mfaChannel) setOtpChannel(userPrefs.mfaChannel);
  }, [userPrefs?.mfaChannel]);

  const saveOtpChannel = async (channel: "off" | "email" | "whatsapp") => {
    setOtpChannel(channel);
    await apiRequest("/api/auth/preferences", {
      method: "PUT",
      body: JSON.stringify({ mfaChannel: channel }),
    });
    showToast({
      title: channel === "off" ? "Login OTP 2FA disabled" : `Login OTP 2FA set to ${channel === "whatsapp" ? "WhatsApp" : "Email"}`,
      variant: "success",
    });
  };

  const { data: mfaStatus } = useQuery({
    queryKey: ["mfa-status"],
    queryFn: () =>
      apiRequest<{ mfaEnabled: boolean; preferredLocale: string; backupCodesRemaining?: number }>(
        "/api/auth/mfa/status",
      ),
  });
  const { data: sessions = [] } = useQuery({
    queryKey: ["auth-sessions"],
    queryFn: () => apiRequest<Array<{ id: string; createdAt: string; expiresAt: string }>>("/api/auth/sessions"),
  });
  const { data: loginLogs = [] } = useQuery({
    queryKey: ["login-activity"],
    queryFn: () => apiRequest<Array<{ id: string; email: string; ipAddress?: string | null; status: string; createdAt: string }>>("/api/auth/login-activity"),
  });

  useEffect(() => {
    if (mfaStatus?.preferredLocale) setLocale(mfaStatus.preferredLocale);
  }, [mfaStatus?.preferredLocale]);

  const startMfaSetup = async () => {
    const res = await apiRequest<{ secret: string; otpauthUrl: string; backupCodes?: string[] }>(
      "/api/auth/mfa/setup",
      { method: "POST" },
    );
    setMfaSecret(res.secret);
    setBackupCodes(res.backupCodes ?? []);
  };
  const verifyMfa = async () => {
    await apiRequest("/api/auth/mfa/enable", { method: "POST", body: JSON.stringify({ code: mfaCode }) });
    setMfaSecret(null);
    setMfaCode("");
    void queryClient.invalidateQueries({ queryKey: ["mfa-status"] });
    showToast({ title: "Two-factor authentication enabled. Save your backup codes!", variant: "success" });
  };
  const disableMfa = async () => {
    await apiRequest("/api/auth/mfa/disable", { method: "POST" });
    void queryClient.invalidateQueries({ queryKey: ["mfa-status"] });
    showToast({ title: "Two-factor authentication disabled", variant: "success" });
  };
  const revokeSession = async (id: string) => {
    await apiRequest(`/api/auth/sessions/${id}`, { method: "DELETE" });
    void queryClient.invalidateQueries({ queryKey: ["auth-sessions"] });
    showToast({ title: "Session revoked", variant: "success" });
  };
  const saveLocale = async (nextLocale: string) => {
    setLocale(nextLocale);
    await apiRequest("/api/auth/me", { method: "PATCH", body: JSON.stringify({ preferredLocale: nextLocale }) });
    showToast({ title: "Language preference saved", variant: "success" });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Shield size={18} className="text-muted-foreground" />
          <CardTitle className="text-base">Security, MFA &amp; Sessions</CardTitle>
        </div>
        <CardDescription>
          Configure two-factor authentication, preferred language, active sessions, and recent login activity.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <p className="font-medium">Login Verification Code (Email / WhatsApp 2FA)</p>
            <p className="text-xs text-muted-foreground">
              Require a 6-digit OTP sent to your email or WhatsApp before signing in.
            </p>
          </div>
          <select
            aria-label="Login 2FA Method"
            value={otpChannel}
            onChange={(e) => void saveOtpChannel(e.target.value as "off" | "email" | "whatsapp")}
            className="h-9 rounded-md border border-input bg-background px-3 text-xs"
          >
            <option value="off">Off (Password only)</option>
            <option value="email">Email OTP</option>
            <option value="whatsapp">WhatsApp OTP</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">Two-Factor Authentication (TOTP)</p>
            <p className="text-xs text-muted-foreground">
              Status: {mfaStatus?.mfaEnabled ? `Enabled (${mfaStatus.backupCodesRemaining ?? 0} backup codes left)` : "Not enabled"}
            </p>
          </div>
          {mfaStatus?.mfaEnabled ? (
            <Button variant="secondary" type="button" onClick={() => void disableMfa()}>
              Disable MFA
            </Button>
          ) : (
            <Button variant="secondary" type="button" onClick={() => void startMfaSetup()}>
              Setup MFA
            </Button>
          )}
        </div>

        {mfaSecret && (
          <div className="space-y-2 rounded border border-border bg-muted/40 p-3 text-xs">
            <p>Add this TOTP secret to your authenticator app: <code className="font-mono font-bold">{mfaSecret}</code></p>
            {backupCodes.length > 0 && (
              <div className="rounded border border-amber-300 bg-amber-50 p-2">
                <p className="font-semibold text-amber-900">Single-Use Recovery Backup Codes (save these safely):</p>
                <div className="mt-1 grid grid-cols-2 sm:grid-cols-4 gap-1 font-mono text-[11px] text-amber-950">
                  {backupCodes.map((c) => (
                    <span key={c} className="rounded bg-white px-1.5 py-0.5 border border-amber-200">{c}</span>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <Input
                placeholder="Enter 6-digit code"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                maxLength={6}
                className="max-w-[160px]"
              />
              <Button type="button" onClick={() => void verifyMfa()}>Verify &amp; Enable</Button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="profile-locale">
            Language / Locale
          </label>
          <select
            id="profile-locale"
            value={locale}
            onChange={(e) => void saveLocale(e.target.value)}
            className="rounded border border-input bg-background px-2 py-1 text-xs"
          >
            <option value="en">English (en)</option>
            <option value="hi">Hindi (hi)</option>
            <option value="as">Assamese (as)</option>
          </select>
        </div>

        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
            Active Sessions ({sessions.length})
          </p>
          <div className="space-y-1 text-xs">
            {sessions.slice(0, 5).map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded border border-border px-2 py-1">
                <span>Issued {new Date(s.createdAt).toLocaleString()}</span>
                <button
                  type="button"
                  onClick={() => void revokeSession(s.id)}
                  className="text-red-600 hover:underline"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
            Recent Login Activity ({loginLogs.length})
          </p>
          <div className="space-y-1 text-xs">
            {loginLogs.slice(0, 5).map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded border border-border px-2 py-1">
                <span>{l.status} · {l.email}</span>
                <span className="text-muted-foreground">{new Date(l.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
