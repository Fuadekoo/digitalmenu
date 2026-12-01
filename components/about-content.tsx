import Image from "next/image";
import { BellRing, Phone, QrCode, Smartphone, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const FEATURES = [
  { icon: Smartphone, title: "Easy browsing", text: "Explore the full menu with photos and descriptions." },
  { icon: Zap, title: "Quick ordering", text: "Send your order to the kitchen in seconds." },
  { icon: BellRing, title: "Live updates", text: "Get notified the moment your order is confirmed." },
  { icon: QrCode, title: "No app needed", text: "Just scan the code on your table." },
];

const STEPS = [
  { title: "Scan the QR code", text: "Point your phone camera at the code on your table." },
  { title: "Browse the menu", text: "Filter by category or search for a dish." },
  { title: "Place your order", text: "Review your cart and send it straight to the kitchen." },
  { title: "Relax", text: "We'll notify you as soon as your order is confirmed." },
];

export function AboutContent() {
  return (
    <div className="pb-12">
      <section className="relative h-56 overflow-hidden sm:h-72">
        <Image src="/fu.jpg" alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-black/20" />
        <div className="absolute inset-0 flex flex-col items-center justify-end p-6 text-center text-white">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">A smarter way to dine</h1>
          <p className="mt-2 max-w-xl text-white/85">Browse, order and get updates — all from your phone.</p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl space-y-14 px-4 pt-10">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Card key={f.title} className="text-center">
              <CardContent className="flex flex-col items-center gap-2">
                <div className="rounded-xl bg-primary/10 p-3 text-primary">
                  <f.icon className="size-5" />
                </div>
                <h3 className="font-semibold">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.text}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="grid items-center gap-10 md:grid-cols-2">
          <div className="space-y-6">
            <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
            <ol className="space-y-5">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-medium">{s.title}</p>
                    <p className="text-sm text-muted-foreground">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { src: "/scan1.jpg", label: "Scan" },
              { src: "/scan2.jpg", label: "Order" },
            ].map((img) => (
              <figure key={img.src} className="space-y-2">
                <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border shadow-sm">
                  <Image src={img.src} alt={img.label} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover" />
                </div>
                <figcaption className="text-center text-sm font-medium">{img.label}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="border-t pt-8 text-center">
          <p className="text-sm text-muted-foreground">Developed by</p>
          <p className="mt-1 text-lg font-semibold">Ebisa Tebelu</p>
          <a
            href="tel:0983061805"
            className="mt-2 inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline"
          >
            <Phone className="size-4" />
            0983061805
          </a>
        </section>
      </div>
    </div>
  );
}
