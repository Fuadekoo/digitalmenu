"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Info, Receipt, UtensilsCrossed } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LiveIndicator } from "@/components/live-indicator";
import { CustomerNotifications } from "./customer-notifications";
import { cn } from "@/lib/utils";

const links = [
  { href: "home", label: "Menu", icon: UtensilsCrossed },
  { href: "myOrders", label: "My orders", icon: Receipt },
  { href: "about", label: "About", icon: Info },
];

export function CustomerHeader({
  base,
  tableName,
  tableNumber,
}: {
  base: string;
  tableName: string;
  tableNumber?: number;
}) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <Link href={`${base}/home`} className="flex items-center gap-2">
          <Image src="/logo.png" alt="" width={32} height={32} className="size-8 rounded-lg object-cover" />
          <span className="hidden font-semibold sm:inline">Digital Menu</span>
        </Link>
        <Badge variant="secondary" className="gap-1 font-medium">
          {tableName}
          {tableNumber !== undefined && <span className="text-muted-foreground">#{tableNumber}</span>}
        </Badge>

        <nav className="ml-6 hidden items-center gap-1 md:flex">
          {links.map((l) => {
            const active = pathname.startsWith(`${base}/${l.href}`);
            return (
              <Link
                key={l.href}
                href={`${base}/${l.href}`}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <LiveIndicator className="hidden sm:inline-flex" />
          <CustomerNotifications />
        </div>
      </div>
    </header>
  );
}

export function CustomerBottomNav({ base }: { base: string }) {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="mx-auto grid h-16 max-w-md grid-cols-3">
        {links.map((l) => {
          const active = pathname.startsWith(`${base}/${l.href}`);
          return (
            <Link
              key={l.href}
              href={`${base}/${l.href}`}
              className={cn(
                "flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <l.icon className={cn("size-5", active && "stroke-[2.5]")} />
              {l.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
