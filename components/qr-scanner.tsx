"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CameraOff, Loader2, RotateCcw, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";

type State =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "verifying" }
  | { kind: "error"; message: string };

const READER_ID = "qr-reader";

export function QrScanner() {
  const router = useRouter();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  const stop = useCallback(async () => {
    const s = scannerRef.current;
    scannerRef.current = null;
    if (s?.isScanning) await s.stop().catch(() => undefined);
    s?.clear();
  }, []);

  const verify = useCallback(
    async (text: string) => {
      setState({ kind: "verifying" });
      await stop();
      try {
        const { redirectUrl } = await api.post<{ redirectUrl: string }>("/api/scan", { url: text });
        router.push(redirectUrl);
      } catch (e) {
        setState({ kind: "error", message: errorMessage(e) });
      }
    },
    [router, stop]
  );

  const start = useCallback(async () => {
    setState({ kind: "scanning" });
    try {
      const scanner = new Html5Qrcode(READER_ID, { verbose: false });
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: (w, h) => ({ width: Math.min(w, h) * 0.7, height: Math.min(w, h) * 0.7 }) },
        (decoded) => void verify(decoded),
        () => undefined
      );
    } catch {
      await stop();
      setState({
        kind: "error",
        message: "We couldn't access your camera. Allow camera access in your browser settings and try again.",
      });
    }
  }, [stop, verify]);

  useEffect(() => () => void stop(), [stop]);

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-5">
      <div className="relative aspect-square w-full overflow-hidden rounded-3xl border-2 border-dashed bg-muted/40">
        <div id={READER_ID} className="absolute inset-0 [&_video]:h-full! [&_video]:w-full! [&_video]:object-cover" />
        {state.kind !== "scanning" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            {state.kind === "verifying" ? (
              <>
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-sm font-medium">Opening your table…</p>
              </>
            ) : state.kind === "error" ? (
              <>
                <CameraOff className="size-8 text-destructive" />
                <p className="text-sm text-destructive">{state.message}</p>
              </>
            ) : (
              <>
                <div className="rounded-2xl bg-background p-4 shadow-sm">
                  <ScanLine className="size-10 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">Use your camera to scan the QR code on your table.</p>
              </>
            )}
          </div>
        )}
      </div>

      {state.kind === "scanning" ? (
        <Button variant="outline" onClick={() => stop().then(() => setState({ kind: "idle" }))}>
          Cancel
        </Button>
      ) : state.kind === "error" ? (
        <Button onClick={start}>
          <RotateCcw /> Try again
        </Button>
      ) : (
        <Button size="lg" onClick={start} disabled={state.kind === "verifying"}>
          <Camera /> Start scanning
        </Button>
      )}
    </div>
  );
}
