import { zodResolver } from "@hookform/resolvers/zod";
import { appRoutes } from "@school-scheduler/shared";
import { GraduationCap, Mail } from "lucide-react";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate } from "react-router";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/auth-context";
import { type LoginChallengeResponse, verifyLoginOtpRequest } from "@/features/auth/auth-api";
import { GoogleAuthButton } from "@/features/auth/google-auth-button";
import { useGoogleLogin, useLogin } from "@/features/auth/auth-hooks";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  rememberMe: z.boolean(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage = () => {
  const auth = useAuth();
  const login = useLogin();
  const googleLogin = useGoogleLogin();
  const [otpChallenge, setOtpChallenge] = useState<LoginChallengeResponse | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpError, setOtpError] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: true,
    },
  });
  const handleGoogleCredential = useCallback(
    (idToken: string) => {
      googleLogin.mutate({
        idToken,
        rememberMe: form.getValues("rememberMe"),
      });
    },
    [form, googleLogin],
  );
  const onSubmit = (values: LoginFormValues): void => {
    login.mutate(values, {
      onSuccess: (res) => {
        if ("requiresOtp" in res && res.requiresOtp) {
          setOtpChallenge(res);
          setOtpCode("");
          setOtpError("");
        }
      },
    });
  };
  const onVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setVerifyingOtp(true);
    setOtpError("");
    try {
      const session = await verifyLoginOtpRequest(otpChallenge.otpChallengeId, otpCode);
      auth.setSession(session, form.getValues("rememberMe"));
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Invalid verification code.");
    } finally {
      setVerifyingOtp(false);
    }
  };
  const isSubmitting = login.isPending || googleLogin.isPending || verifyingOtp;

  if (auth.isAuthenticated) {
    return <Navigate replace to={appRoutes.dashboard} />;
  }

  return (
    <div className="grid min-h-screen bg-[#C9DFEF] px-4 py-6 text-[#111827]">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between self-start">
        <Link className="text-sm font-bold tracking-wide text-[#1E3A5F] uppercase" to={appRoutes.landing}>
          Sudo Timetable
        </Link>
        <div />
      </div>

      <main className="mx-auto flex w-full max-w-md items-center">
        <Card className="w-full rounded-sm border-[#B8C4CC] bg-white shadow-md">
          <CardHeader className="border-b border-[#D9D9D9] bg-[#EAF4F6] text-center">
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-sm border border-[#B8C4CC] bg-[#1E3A5F] text-white">
              <GraduationCap aria-hidden="true" size={22} />
            </div>
            <CardTitle className="text-base font-bold uppercase tracking-wider text-[#1E3A5F]">
              Sudo Timetable
            </CardTitle>
            <CardDescription className="text-xs text-[#374151]">
              Sign in to manage institution and personal academic schedules.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {otpChallenge ? (
              <form className="space-y-4" onSubmit={(e) => void onVerifyOtp(e)}>
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
                  <p className="font-medium">
                    Enter the 6-digit code sent via{" "}
                    <strong>{otpChallenge.channel === "whatsapp" ? "WhatsApp" : "Email"}</strong> to{" "}
                    <span className="font-mono">{otpChallenge.maskedDestination}</span>.
                  </p>
                  {otpChallenge.devOtpPreview && (
                    <p className="mt-1 text-[11px] text-primary font-mono">
                      Dev preview code: <strong>{otpChallenge.devOtpPreview}</strong>
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="otp-code">
                    Verification Code
                  </label>
                  <Input
                    id="otp-code"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    required
                  />
                  {otpError && <p className="text-xs text-red-600">{otpError}</p>}
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1" disabled={verifyingOtp} type="submit">
                    {verifyingOtp ? "Verifying..." : "Verify & Sign In"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setOtpChallenge(null)}
                  >
                    Back
                  </Button>
                </div>
              </form>
            ) : (
            <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="email">
                  Email
                </label>
                <Input
                  autoComplete="email"
                  disabled={isSubmitting}
                  id="email"
                  inputMode="email"
                  placeholder="teacher@school.edu"
                  {...form.register("email")}
                />
                {form.formState.errors.email ? (
                  <p className="text-sm text-muted-foreground">
                    {form.formState.errors.email.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="password">
                  Password
                </label>
                <Input
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  id="password"
                  placeholder="Minimum 8 characters"
                  type="password"
                  {...form.register("password")}
                />
                {form.formState.errors.password ? (
                  <p className="text-sm text-muted-foreground">
                    {form.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-3">
                <label
                  className="flex items-center gap-2 text-sm text-muted-foreground"
                  htmlFor="rememberMe"
                >
                  <Checkbox
                    disabled={isSubmitting}
                    id="rememberMe"
                    {...form.register("rememberMe")}
                  />
                  Remember me
                </label>
                <Link
                  className="text-sm font-medium text-blue-600 hover:underline"
                  to="/forgot-password"
                >
                  Forgot password?
                </Link>
              </div>

              <Button className="w-full" disabled={isSubmitting} type="submit">
                <Mail aria-hidden="true" size={17} />
                {login.isPending ? "Signing in" : "Continue"}
              </Button>
            </form>
            )}

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">or</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <GoogleAuthButton
              intent="login"
              isPending={googleLogin.isPending}
              onCredential={handleGoogleCredential}
              rememberMe={form.watch("rememberMe")}
            />

            <p className="mt-6 text-center text-xs text-muted-foreground">
              Version {import.meta.env.VITE_APP_VERSION ?? "0.1.0"}
            </p>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              New to Sudo Timetable?{" "}
              <Link className="font-medium text-foreground" to={appRoutes.register}>
                Create an account
              </Link>
            </p>

            <div className="mt-5 grid gap-3 border-t border-border pt-4 text-xs text-muted-foreground sm:grid-cols-2">
              <div className="space-y-1">
                <p className="font-semibold text-foreground">Contact Us</p>
                <p>
                  Company:{" "}
                  <a
                    className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
                    href="https://www.stoweresearch.com/"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Stowe Research International
                  </a>
                </p>
                <p>Contact: <span className="text-foreground">RS Tanwar / Animesh Mishra</span></p>
                <p>Employee: <span className="text-foreground">Jitendra Pandey</span></p>
                <p>
                  Email:{" "}
                  <a
                    className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
                    href="mailto:jpandey@stoweresearch.in"
                  >
                    jpandey@stoweresearch.in
                  </a>
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-foreground">Help</p>
                <p>Need guidance on using Sudo Timetable?</p>
                <p>
                  <a
                    className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
                    href="/sudo-timetable-user-manual.pdf"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Sudo Timetable — User Manual (PDF)
                  </a>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};
