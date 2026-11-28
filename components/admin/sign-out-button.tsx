"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";

export async function signOut(lang: string) {
  await api.post("/api/auth/logout").catch(() => undefined);
  // Full reload clears all cached staff data.
  window.location.href = `/${lang}/signin`;
}

export function SignOutButton({ lang }: { lang: string }) {
  return (
    <Button variant="outline" onClick={() => signOut(lang)}>
      <LogOut /> Sign out
    </Button>
  );
}
