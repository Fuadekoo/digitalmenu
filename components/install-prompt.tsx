"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Offers to install the PWA when the browser supports it. */
export function InstallPrompt() {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!event) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-sm items-center gap-3 rounded-2xl border bg-background p-3 shadow-xl animate-in slide-in-from-bottom-6 sm:right-4 sm:left-auto">
      <div className="rounded-xl bg-primary/10 p-2 text-primary">
        <Download className="size-5" />
      </div>
      <div className="flex-1 text-sm">
        <p className="font-medium">Install Digital Menu</p>
        <p className="text-muted-foreground">Faster access from your home screen.</p>
      </div>
      <Button
        size="sm"
        onClick={async () => {
          await event.prompt();
          setEvent(null);
        }}
      >
        Install
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={() => setEvent(null)} aria-label="Dismiss">
        <X />
      </Button>
    </div>
  );
}
