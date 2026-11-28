"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Info, Receipt, UtensilsCrossed } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LiveIndicator } from "@/components/live-indicator";
import { CustomerNotifications } from "./customer-notifications";
import { cn, fileUrl } from "@/lib/utils";

const links = [
  { href: "home", label: "Menu", icon: UtensilsCrossed },
  { href: "myOrders", label: "My orders", icon: Receipt },
  { href: "about", label: "About", icon: Info },
];

export function CustomerHeader({
  base,
  tableName,
  tableNumber,
  orgName,
  orgLogo,
}: {
  base: string;
  tableName: string;
  tableNumber?: number;
  orgName: string;
  orgLogo: string | null;
}) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <Link href={`${base}/home`} className="flex min-w-0 items-center gap-2">
          <span className="relative size-8 shrink-0 overflow-hidden rounded-lg">
            <Image src={orgLogo ? fileUrl(orgLogo) : "/logo.png"} alt="" fill sizes="32px" className="object-cover" />
          </span>
          <span className="hidden truncate font-semibold sm:inline">{orgName}</span>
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
