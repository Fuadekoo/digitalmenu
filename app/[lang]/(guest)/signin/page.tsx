"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { api, errorMessage } from "@/lib/api-client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DEFAULT_LANG } from "@/lib/constants";
import { loginSchema, type LoginInput } from "@/lib/zodSchema";

export default function SignInPage() {
  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-muted/30 px-4 py-10">
      <Suspense>
        <SignInForm />
      </Suspense>
    </div>
  );
}

function SignInForm() {
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    let homePage: string;
    try {
      // Sets the httpOnly JWT cookie; the token is also returned for API clients.
      ({ homePage } = await api.post<{ homePage: string }>("/api/auth/login", values));
    } catch (e) {
      setError(errorMessage(e));
      return;
    }
    const callbackUrl = params.get("callbackUrl");
    // Only follow same-site relative paths; otherwise go to the first page this role may open.
    const target =
      callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : `/${DEFAULT_LANG}/${homePage}`;
    // Full navigation so the staff layout renders with the new session.
    window.location.assign(target);
  });

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center">
        <Image src="/logo.png" alt="" width={48} height={48} className="mx-auto mb-2 size-12 rounded-xl object-cover" />
        <CardTitle className="text-xl">Staff sign in</CardTitle>
        <CardDescription>Manage your menu, tables and orders.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate>
          <FieldGroup className="gap-4">
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </div>
            )}
            <Field data-invalid={!!errors.phone}>
              <FieldLabel htmlFor="phone">Phone number</FieldLabel>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="username"
                placeholder="09…"
                autoFocus
                aria-invalid={!!errors.phone}
                {...form.register("phone")}
              />
              <FieldError errors={[errors.phone]} />
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="pr-10"
                  aria-invalid={!!errors.password}
                  {...form.register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <FieldError errors={[errors.password]} />
            </Field>
            <Button type="submit" size="lg" className="mt-2 h-10 w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Sign in
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
