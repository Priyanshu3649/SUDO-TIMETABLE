import { zodResolver } from "@hookform/resolvers/zod";
import { appRoutes } from "@school-scheduler/shared";
import { GraduationCap, Mail } from "lucide-react";
import { useCallback } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate } from "react-router";
import { z } from "zod";

import { ThemeToggle } from "@/components/layout/theme-toggle";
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
    login.mutate(values);
  };
  const isSubmitting = login.isPending || googleLogin.isPending;

  if (auth.isAuthenticated) {
    return <Navigate replace to={appRoutes.dashboard} />;
  }

  return (
    <div className="grid min-h-screen bg-background px-4 py-6 text-foreground">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between self-start">
        <Link className="text-sm font-semibold" to={appRoutes.landing}>
          Sudo Timetable
        </Link>
        <ThemeToggle />
      </div>

      <main className="mx-auto flex w-full max-w-md items-center">
        <Card className="w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-surface">
              <GraduationCap aria-hidden="true" size={22} />
            </div>
            <CardTitle>Sudo Timetable</CardTitle>
            <CardDescription>
              Sign in to manage personal and institution timetables.
            </CardDescription>
          </CardHeader>
          <CardContent>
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
                <p>Name: <span className="text-foreground">Priyanshu</span></p>
                <p>
                  Email:{" "}
                  <a
                    className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
                    href="mailto:pandeypriyanshu53@gmail.com"
                  >
                    pandeypriyanshu53@gmail.com
                  </a>
                </p>
                <p>
                  Phone:{" "}
                  <a
                    className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
                    href="tel:+919313686893"
                  >
                    9313686893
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
