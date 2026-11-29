"use client";

import { useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Banknote, ChevronRight, ConciergeBell, Eye, EyeOff, Loader2, ShieldCheck, Sparkles, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { api, errorMessage } from "@/lib/api-client";
import { DEFAULT_LANG } from "@/lib/constants";
import type { DemoAccountKey } from "@/lib/demo";
import { cn } from "@/lib/utils";
import { loginSchema, type LoginInput } from "@/lib/zodSchema";

export interface DemoButton {
  key: DemoAccountKey;
  label: string;
  name: string;
  description: string;
}

const ICONS: Record<DemoAccountKey, typeof ShieldCheck> = {
  admin: ShieldCheck,
  manager: UserCog,
  cashier: Banknote,
  waiter: ConciergeBell,
};

export function SignInForm({ demoAccounts }: { demoAccounts: DemoButton[] }) {
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [demoLoading, setDemoLoading] = useState<DemoAccountKey | null>(null);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;
  const busy = isSubmitting || demoLoading !== null;

  const go = (homePage: string) => {
    const callbackUrl = params.get("callbackUrl");
    // Only follow same-site relative paths; otherwise go to the first page this role may open.
    const target =
      callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : `/${DEFAULT_LANG}/${homePage}`;
    // Full navigation so the staff layout renders with the new session.
    window.location.assign(target);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      // Sets the httpOnly JWT cookie; the token is also returned for API clients.
      const { homePage } = await api.post<{ homePage: string }>("/api/auth/login", values);
      go(homePage);
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  const demoSignIn = async (key: DemoAccountKey) => {
    setError(null);
    setDemoLoading(key);
    try {
      const { homePage } = await api.post<{ homePage: string }>("/api/auth/demo", { account: key });
      go(homePage);
    } catch (e) {
      setError(errorMessage(e));
      setDemoLoading(null);
    }
  };

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center">
        <Image src="/logo.png" alt="" width={48} height={48} className="mx-auto mb-2 size-12 rounded-xl object-cover" />
        <CardTitle className="text-xl">Staff sign in</CardTitle>
        <CardDescription>Manage your menu, tables and orders.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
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
                autoFocus={demoAccounts.length === 0}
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
            <Button type="submit" size="lg" className="mt-2 h-10 w-full" disabled={busy}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Sign in
            </Button>
          </FieldGroup>
        </form>

        {demoAccounts.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" /> Try a demo account
              </span>
              <Separator className="flex-1" />
            </div>
            <div className="grid gap-2">
              {demoAccounts.map((a) => {
                const Icon = ICONS[a.key];
                const loading = demoLoading === a.key;
                return (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => demoSignIn(a.key)}
                    disabled={busy}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl border bg-background p-3 text-left transition-colors hover:border-primary/50 hover:bg-accent/40 disabled:opacity-60",
                      loading && "border-primary bg-accent/40"
                    )}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      {loading ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {a.label} <span className="font-normal text-muted-foreground">· {a.name}</span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{a.description}</span>
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </button>
                );
              })}
            </div>
            <p className="text-center text-xs text-muted-foreground">Demo mode — turn it off with DEMO_MODE=false.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
