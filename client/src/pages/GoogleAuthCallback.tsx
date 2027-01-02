import { appRoutes } from "@school-scheduler/shared";
import { ArrowLeft, Building2, Mail, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { googleExchangeRequest } from "@/features/auth/auth-api";
import { useAuth } from "@/features/auth/auth-context";
import { readGoogleRedirectPreferences } from "@/features/auth/google-auth-button";
import { ApiClientError, createApiUrl } from "@/lib/api";
import { queryClient } from "@/lib/query-client";

interface CallbackErrorState {
  code: string;
  message: string;
}

export const GoogleAuthCallbackPage = () => {
  const auth = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const code = searchParams.get("code");
  const urlError = searchParams.get("error");
  const urlMessage = searchParams.get("message");
  const [errorState, setErrorState] = useState<CallbackErrorState | null>(() =>
    urlError
      ? {
          code: urlError,
          message:
            urlMessage ||
            "This account is not part of any institution. Please contact your school administrator.",
        }
      : null,
  );

  useEffect(() => {
    if (urlError) return undefined;

    let active = true;

    if (!code) {
      setErrorState({
        code: "GOOGLE_CODE_MISSING",
        message: "Google did not return a valid authentication code. Please try again.",
      });
      return undefined;
    }

    void googleExchangeRequest(code)
      .then((session) => {
        if (!active) return;

        const preferences = readGoogleRedirectPreferences();
        auth.setSession(session, preferences.rememberMe);
        void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
        showToast({
          title: preferences.intent === "register" ? "Account created" : "Login successful",
          variant: "success",
        });
        navigate(
          preferences.intent === "register" ? appRoutes.onboarding : appRoutes.dashboard,
          { replace: true },
        );
      })
      .catch((err) => {
        if (!active) return;
        const apiErr = err instanceof ApiClientError ? err : null;
        setErrorState({
          code: apiErr?.code ?? "GOOGLE_AUTH_FAILED",
          message:
            apiErr?.message ??
            "The Google login link is invalid or expired. Please try again.",
        });
      });

    return () => {
      active = false;
    };
  }, [auth, code, navigate, showToast, urlError]);

  if (errorState) {
    const isNotMember = errorState.code === "NOT_INSTITUTION_MEMBER";
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-4 py-10 text-[#111827]">
        <Card className="w-full max-w-md border-[#B8C4CC] bg-white shadow-lg">
          <CardHeader className="space-y-2 border-b border-[#E5E7EB] pb-4">
            <div className="flex items-center gap-2 text-[#2454D7]">
              <Building2 size={20} />
              <span className="text-xs font-bold uppercase tracking-wider">Sudo Timetable</span>
            </div>
            <CardTitle className="text-lg text-[#111827]">
              {isNotMember ? "Not Part of an Institution" : "Google Sign-In Could Not Complete"}
            </CardTitle>
            <CardDescription className="text-xs text-[#555F68]">
              {isNotMember
                ? "Your Google account is not currently registered with any school on Sudo Timetable."
                : errorState.message}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-4 text-xs text-[#374151]">
            {isNotMember && (
              <div className="space-y-1.5 rounded border border-[#B8C4CC] bg-[#EAF4F6] p-3">
                <p className="font-semibold text-[#1E3A5F]">
                  Want to join or register your institution?
                </p>
                <p className="text-[#374151]">
                  Please contact our organizing body directly to get your school or account onboarded:
                </p>
                <div className="pt-1 space-y-0.5 text-[11px]">
                  <p>
                    Company:{" "}
                    <a
                      href="https://www.stoweresearch.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#2454D7] underline"
                    >
                      Stowe Research International
                    </a>
                  </p>
                  <p>Contact: <span className="font-medium text-[#111827]">RS Tanwar / Animesh Mishra</span></p>
                  <p>Employee: <span className="font-medium text-[#111827]">Jitendra Pandey</span></p>
                  <p className="flex items-center gap-1">
                    <Mail size={11} className="text-[#2454D7]" />
                    <a
                      href="mailto:jpandey@stoweresearch.in"
                      className="font-medium text-[#2454D7] underline"
                    >
                      jpandey@stoweresearch.in
                    </a>
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                className="flex-1 bg-[#2454D7] text-white hover:bg-[#1a3fa0]"
                onClick={() => {
                  window.location.href = createApiUrl("/api/auth/google/start");
                }}
              >
                <RefreshCw size={14} />
                Try with another ID
              </Button>
              <Button asChild variant="outline" className="flex-1">
                <Link to={appRoutes.login}>
                  <ArrowLeft size={14} />
                  Go back
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main
      aria-busy="true"
      className="flex min-h-screen items-center justify-center bg-white px-4 text-[#111827]"
    >
      <p className="text-sm text-[#555F68]">Completing Google sign-in...</p>
    </main>
  );
};
