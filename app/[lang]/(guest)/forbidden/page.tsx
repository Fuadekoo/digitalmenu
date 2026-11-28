import Link from "next/link";
import { QrCode, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_LANG } from "@/lib/constants";

export const metadata = { title: "Link not valid" };

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="rounded-2xl bg-destructive/10 p-4">
        <ShieldAlert className="size-8 text-destructive" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">This link isn&apos;t valid</h1>
      <p className="max-w-sm text-muted-foreground">
        The table link may have expired or been typed incorrectly. Scan the QR code on your table to open the menu.
      </p>
      <Button asChild size="lg" className="mt-2">
        <Link href={`/${DEFAULT_LANG}/scan`}>
          <QrCode /> Scan QR code
        </Link>
      </Button>
    </div>
  );
}
