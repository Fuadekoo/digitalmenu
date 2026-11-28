"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Bell, BellRing, CheckCheck, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiMutation } from "@/hooks/use-api";
import { usePushSubscription } from "@/hooks/use-push-subscription";
import { api, errorMessage } from "@/lib/api-client";
import { NOTIFICATION_TYPE } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/lib/types";

export function CustomerNotifications() {
  const { passcode, tid } = useParams<{ passcode: string; tid: string }>();
  const headers = { "x-table-passcode": passcode };
  const url = `/api/tables/${tid}/notifications`;

  const { data, isLoading } = useQuery({
    queryKey: ["table-notifications", tid],
    queryFn: () => api.get<AppNotification[]>(url, undefined, headers),
  });
  const markRead = useApiMutation(
    (body: { ids: string[] } | { all: true }) => api.patch(url, body, headers),
    { invalidate: ["table-notifications"] }
  );
  const push = usePushSubscription();

  const items = data ?? [];
  const unread = items.filter((n) => !n.isRead).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Order updates (${unread} unread)`}>
          <Bell />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm font-semibold">Order updates</p>
          <Button variant="ghost" size="sm" disabled={!unread} onClick={() => markRead.mutate({ all: true })}>
            <CheckCheck /> Mark read
          </Button>
        </div>
        <Separator />
        <ScrollArea className="max-h-80">
          {isLoading ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
              <Bell className="size-5" />
              Updates about your orders will appear here.
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((n) => {
                const ok = n.type === NOTIFICATION_TYPE.ORDER_CONFIRMED || n.type === NOTIFICATION_TYPE.PAYMENT_VERIFIED;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => !n.isRead && markRead.mutate({ ids: [n.id] })}
                      className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-muted/60", !n.isRead && "bg-accent/50")}
                    >
                      {ok ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{n.title}</span>
                        <span className="block text-sm text-muted-foreground">{n.message}</span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
        {push.status === "unsubscribed" && (
          <>
            <Separator />
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-xs text-muted-foreground">Get notified on your phone when your food is ready.</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  push
                    .subscribe()
                    .then(() => toast.success("Notifications enabled"))
                    .catch((e) => toast.error(errorMessage(e) || "Notifications are blocked in your browser settings."))
                }
              >
                <BellRing /> Enable
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
