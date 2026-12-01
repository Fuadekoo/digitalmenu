import Image from "next/image";
import Link from "next/link";
import { BellRing, QrCode, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { InstallPrompt } from "@/components/install-prompt";
import { DEFAULT_LANG } from "@/lib/constants";

const STEPS = [
  { icon: QrCode, title: "Scan", text: "Scan the QR code on your table." },
  { icon: UtensilsCrossed, title: "Choose", text: "Browse dishes with photos and prices." },
  { icon: ShoppingBag, title: "Order", text: "Send your order straight to the kitchen." },
  { icon: BellRing, title: "Relax", text: "Get notified when it's confirmed." },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,var(--color-accent),transparent_60%)]" />
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-24">
            <div className="space-y-6 text-center md:text-left">
              <span className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
                <span className="size-1.5 rounded-full bg-primary" /> Contactless ordering
              </span>
              <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                Your table&apos;s menu, <span className="text-primary">one scan away.</span>
              </h1>
              <p className="mx-auto max-w-md text-lg text-muted-foreground md:mx-0">
                Browse the menu, order and follow your food — no app and no waiting for a waiter.
              </p>
              <div className="flex flex-col justify-center gap-3 sm:flex-row md:justify-start">
                <Button size="lg" className="h-12 px-6 text-base" asChild>
                  <Link href={`/${DEFAULT_LANG}/scan`}>
                    <QrCode /> Scan your table
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
                  <Link href={`/${DEFAULT_LANG}/about`}>How it works</Link>
                </Button>
              </div>
            </div>
            <div className="relative mx-auto aspect-square w-full max-w-md">
              <div className="absolute inset-6 rotate-3 rounded-[2rem] bg-primary/15" />
              <div className="relative h-full overflow-hidden rounded-[2rem] border shadow-2xl">
                <Image src="/fu.jpg" alt="A served dish" fill priority sizes="(max-width: 768px) 100vw, 448px" className="object-cover" />
              </div>
            </div>
          </div>
        </section>

        <section className="border-t bg-muted/30">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <div key={s.title} className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                    <s.icon className="size-5" />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">Step {i + 1}</span>
                </div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        <p>© {new Date().getFullYear()} Digital Menu</p>
        <p className="mt-1">
          Developed by <span className="font-medium text-foreground">Ebisa Tebelu</span> ·{" "}
          <a href="tel:0983061805" className="underline-offset-4 hover:underline">
            0983061805
          </a>
        </p>
      </footer>
      <InstallPrompt />
    </div>
  );
}
