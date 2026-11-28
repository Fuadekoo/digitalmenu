import { QrScanner } from "@/components/qr-scanner";

export const metadata = { title: "Scan your table" };

export default function ScanPage() {
  return (
    <div className="flex flex-col items-center gap-6 px-4 py-10">
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Scan your table</h1>
        <p className="text-sm text-muted-foreground">You&apos;ll be taken straight to the menu.</p>
      </div>
      <QrScanner />
    </div>
  );
}
