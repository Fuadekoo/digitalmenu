"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Hourglass, Landmark, Receipt, RefreshCw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardAction } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/status-badge";
import { PayByBankDialog } from "@/components/customer/pay-by-bank-dialog";
import { api } from "@/lib/api-client";
import { cn, formatPrice, shortCode } from "@/lib/utils";
import type { OrderDetail } from "@/lib/types";

const STEPS = ["Sent", "Confirmed", "Enjoy!"];

export default function MyOrdersPage() {
  const { lang, passcode, tid } = useParams<{ lang: string; passcode: string; tid: string }>();
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => api.get<OrderDetail[]>("/api/orders"),
    refetchInterval: 30_000,
  });
  const [paying, setPaying] = useState<OrderDetail | null>(null);

  return (
    <div className="flex flex-col gap-4 px-4 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My orders</h1>
          <p className="text-sm text-muted-foreground">Orders placed from this device.</p>
        </div>
        <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching} aria-label="Refresh">
          <RefreshCw className={cn(isFetching && "animate-spin")} />
        </Button>
      </div>

      {isLoading ? (
        Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-48 w-full rounded-xl" />)
      ) : !data?.length ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-background px-6 py-16 text-center">
          <div className="rounded-full bg-accent p-3">
            <Receipt className="size-6 text-primary" />
          </div>
          <p className="font-medium">No orders yet</p>
          <p className="text-sm text-muted-foreground">When you place an order it will show up here with live status.</p>
          <Button asChild className="mt-2">
            <Link href={`/${lang}/${passcode}/${tid}/home`}>Browse the menu</Link>
          </Button>
        </div>
      ) : (
        data.map((order) => {
          const status = order.status.toLowerCase();
          const step = status === "pending" ? 0 : status === "rejected" ? -1 : 2;
          return (
            <Card key={order.id}>
              <CardHeader>
                <CardTitle className="font-mono">{shortCode(order.orderCode)}</CardTitle>
                <CardDescription>
                  {order.table?.name ?? "—"} · {format(new Date(order.createdAt), "MMM d, h:mm a")}
                </CardDescription>
                <CardAction className="flex flex-col items-end gap-1">
                  <OrderStatusBadge status={order.status} />
                  {status !== "rejected" && <PaymentStatusBadge status={order.paymentStatus} />}
                </CardAction>
              </CardHeader>
              <CardContent className="space-y-4">
                {step >= 0 ? (
                  <ol className="grid grid-cols-3 gap-2" aria-label="Order progress">
                    {STEPS.map((label, i) => (
                      <li key={label} className="space-y-1.5">
                        <div
                          className={cn(
                            "h-1.5 rounded-full",
                            i <= step ? "bg-primary" : "bg-muted",
                            i === step && status === "pending" && "animate-pulse"
                          )}
                        />
                        <p className={cn("text-xs", i <= step ? "font-medium text-foreground" : "text-muted-foreground")}>{label}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    This order couldn&apos;t be accepted. Please ask a waiter for help.
                  </p>
                )}

                <ul className="space-y-1.5 text-sm">
                  {order.orderItems.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3">
                      <span className="truncate">
                        <span className="text-muted-foreground tabular-nums">{item.quantity}×</span> {item.product.name}
                      </span>
                      <span className="tabular-nums">{formatPrice(item.price * item.quantity)}</span>
                    </li>
                  ))}
                </ul>
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(order.totalPrice)}</span>
                </div>
                <PaymentSection order={order} onPay={() => setPaying(order)} />
              </CardContent>
            </Card>
          );
        })
      )}
      <PayByBankDialog order={paying} onOpenChange={(o) => !o && setPaying(null)} />
    </div>
  );
}

function PaymentSection({ order, onPay }: { order: OrderDetail; onPay: () => void }) {
  if (order.status.toLowerCase() === "rejected" || order.paymentStatus === "paid") return null;
  const lastRejected = order.payments.find((p) => p.status === "rejected");

  if (order.paymentStatus === "pending") {
    return (
      <p className="flex items-center gap-2 rounded-lg bg-warning/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
        <Hourglass className="size-4 shrink-0" /> Your receipt is being checked. You&apos;ll be notified once it&apos;s confirmed.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {lastRejected && (
        <p className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <XCircle className="size-4 shrink-0" /> Your last receipt couldn&apos;t be verified. Try again or ask a waiter.
        </p>
      )}
      <Button variant="outline" className="w-full" onClick={onPay}>
        <Landmark /> Paid by bank transfer? Send receipt
      </Button>
      <p className="text-center text-xs text-muted-foreground">Or pay your waiter in cash.</p>
    </div>
  );
}
