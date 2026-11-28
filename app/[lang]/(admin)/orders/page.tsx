"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { Banknote, Check, ExternalLink, Eye, Landmark, Loader2, Plus, UserRound, X } from "lucide-react";
import { SafeImage as Image } from "@/components/safe-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, useTableState, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/status-badge";
import { NewOrderDialog } from "@/components/admin/new-order-dialog";
import { RecordPaymentDialog, type PayableOrder } from "@/components/admin/record-payment-dialog";
import { useStaff } from "@/components/admin/staff-context";
import { useApiMutation, usePaginatedList } from "@/hooks/use-api";
import { api } from "@/lib/api-client";
import { cn, fileUrl, formatPrice, shortCode } from "@/lib/utils";
import type { OrderDetail, OrderSummary, Payment } from "@/lib/types";

const KEY = "orders";
type StatusFilter = "all" | "pending" | "confirmed" | "rejected";
type PaymentFilter = "all" | "unpaid" | "pending" | "paid";

export default function OrdersPage() {
  const { can } = useStaff();
  const table = useTableState();
  const [status, setStatus] = useState<StatusFilter>(can("orders.manage") ? "pending" : "all");
  const [payment, setPayment] = useState<PaymentFilter>("all");
  const params = {
    ...table.params,
    status: status === "all" ? undefined : status,
    paymentStatus: payment === "all" ? undefined : payment,
  };
  const { data, isLoading, isFetching } = usePaginatedList<OrderSummary>(KEY, "/api/admin/orders", params);

  const [viewing, setViewing] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<PayableOrder | null>(null);
  const [paying, setPaying] = useState<PayableOrder | null>(null);
  const [creating, setCreating] = useState(false);

  const confirm = useApiMutation((id: string) => api.post(`/api/admin/orders/${id}/confirm`), {
    success: "Order confirmed — the guest has been notified",
    invalidate: [KEY, "dashboard", "order"],
  });
  const reject = useApiMutation((id: string) => api.post(`/api/admin/orders/${id}/reject`), {
    success: "Order rejected",
    invalidate: [KEY, "dashboard", "order"],
    onSuccess: () => setRejecting(null),
  });

  const canPay = (o: { status: string; paymentStatus: string }) =>
    can("payments.record") && o.status.toLowerCase() !== "rejected" && o.paymentStatus !== "paid";

  const columns: Column<OrderSummary>[] = [
    {
      key: "order",
      header: "Order",
      cell: (o) => (
        <div>
          <p className="flex items-center gap-1.5 font-mono font-medium">
            {shortCode(o.orderCode)}
            {o.source === "staff" && (
              <Badge variant="outline" className="font-sans font-normal" title={`Taken by ${o.takenBy?.username ?? "staff"}`}>
                <UserRound /> {o.takenBy?.username ?? "Staff"}
              </Badge>
            )}
          </p>
          <p className="text-xs text-muted-foreground" title={format(new Date(o.createdAt), "PPpp")}>
            {formatDistanceToNow(new Date(o.createdAt), { addSuffix: true })}
          </p>
        </div>
      ),
    },
    {
      key: "table",
      header: "Table",
      cell: (o) =>
        o.table ? (
          <div>
            <p className="font-medium">
              {o.table.name} <span className="text-muted-foreground">#{o.table.tNumber}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {[o.clientName, o.table.waiter && `Waiter: ${o.table.waiter.username}`].filter(Boolean).join(" · ") || "—"}
            </p>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "total",
      header: "Total",
      cell: (o) => (
        <div className="tabular-nums">
          <p className="font-medium">{formatPrice(o.totalPrice)}</p>
          <p className="text-xs text-muted-foreground">{o._count.orderItems} item{o._count.orderItems === 1 ? "" : "s"}</p>
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (o) => <OrderStatusBadge status={o.status} /> },
    { key: "payment", header: "Payment", cell: (o) => <PaymentStatusBadge status={o.paymentStatus} /> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "text-right",
      mobile: "footer",
      cell: (o) => {
        const pending = o.status.toLowerCase() === "pending";
        const busy = (confirm.isPending && confirm.variables === o.id) || (reject.isPending && reject.variables === o.id);
        return (
          <div className="flex items-center justify-end gap-1.5 max-md:[&>button:not(:first-child)]:flex-1">
            <Button variant="ghost" size="icon-sm" onClick={() => setViewing(o.id)} aria-label="View order">
              <Eye />
            </Button>
            {pending && can("orders.manage") ? (
              <>
                <Button variant="outline" size="sm" onClick={() => setRejecting(o)} disabled={busy}>
                  <X /> <span className="md:max-lg:hidden">Reject</span>
                </Button>
                <Button size="sm" onClick={() => confirm.mutate(o.id)} disabled={busy}>
                  {confirm.isPending && confirm.variables === o.id ? <Loader2 className="animate-spin" /> : <Check />}
                  <span className="md:max-lg:hidden">Confirm</span>
                </Button>
              </>
            ) : canPay(o) ? (
              <Button
                size="sm"
                variant="outline"
                // A guest's receipt is reviewed in the order panel; otherwise record a payment.
                onClick={() => (o.paymentStatus === "pending" ? setViewing(o.id) : setPaying(o))}
              >
                <Banknote /> <span className="md:max-lg:hidden">{o.paymentStatus === "pending" ? "Review" : "Payment"}</span>
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Orders"
        description={
          can("orders.view_all")
            ? "All orders. Confirm new ones — guests are notified instantly."
            : "Orders for the tables assigned to you."
        }
        actions={
          can("orders.create") && (
            <Button onClick={() => setCreating(true)}>
              <Plus /> New order
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(o) => o.id}
        pagination={data?.pagination}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search code, guest, phone or table…"
        emptyTitle={status === "pending" ? "No pending orders" : "No orders"}
        emptyDescription={status === "pending" ? "New orders will appear here in real time." : "Orders will appear here."}
        toolbar={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Tabs value={status} onValueChange={(v) => { setStatus(v as StatusFilter); table.onPageChange(1); }}>
              <TabsList className="max-w-full overflow-x-auto max-sm:w-full">
                <TabsTrigger value="pending">Pending</TabsTrigger>
                <TabsTrigger value="confirmed">Confirmed</TabsTrigger>
                <TabsTrigger value="rejected">Rejected</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>
            </Tabs>
            <Select value={payment} onValueChange={(v) => { setPayment(v as PaymentFilter); table.onPageChange(1); }}>
              <SelectTrigger size="sm" className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All payments</SelectItem>
                <SelectItem value="unpaid">Unpaid</SelectItem>
                <SelectItem value="pending">Receipt to verify</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
        {...table}
      />

      <OrderSheet
        orderId={viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        onConfirm={(id) => confirm.mutate(id)}
        onReject={setRejecting}
        onPay={setPaying}
        confirming={confirm.isPending}
      />

      <NewOrderDialog open={creating} onOpenChange={setCreating} onCreated={(o) => setViewing(o.id)} />
      <RecordPaymentDialog order={paying} onOpenChange={(o) => !o && setPaying(null)} />

      <ConfirmDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title={`Reject order ${rejecting ? shortCode(rejecting.orderCode) : ""}?`}
        description="The guest will be notified that their order could not be accepted."
        confirmLabel="Reject order"
        loading={reject.isPending}
        onConfirm={() => rejecting && reject.mutate(rejecting.id)}
      />
    </div>
  );
}

function OrderSheet({
  orderId,
  onOpenChange,
  onConfirm,
  onReject,
  onPay,
  confirming,
}: {
  orderId: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (id: string) => void;
  onReject: (order: PayableOrder) => void;
  onPay: (order: PayableOrder) => void;
  confirming: boolean;
}) {
  const { can } = useStaff();
  const { data: order, isLoading } = useQuery({
    queryKey: ["order", orderId],
    enabled: !!orderId,
    queryFn: () => api.get<OrderDetail>(`/api/admin/orders/${orderId}`),
  });
  const verify = useApiMutation(
    ({ id, approve }: { id: string; approve: boolean }) => api.post(`/api/admin/payments/${id}/verify`, { approve }),
    { success: (_d, v) => (v.approve ? "Payment verified" : "Receipt rejected"), invalidate: ["orders", "order", "dashboard"] }
  );

  const pending = order?.status.toLowerCase() === "pending";
  const paid = order?.payments.filter((p) => p.status === "verified").reduce((s, p) => s + p.amount, 0) ?? 0;
  const payable = order && can("payments.record") && order.status.toLowerCase() !== "rejected" && order.paymentStatus !== "paid";

  return (
    <Sheet open={!!orderId} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle className="flex flex-wrap items-center gap-2">
            Order {order ? shortCode(order.orderCode) : ""}
            {order && <OrderStatusBadge status={order.status} />}
            {order && <PaymentStatusBadge status={order.paymentStatus} />}
          </SheetTitle>
          <SheetDescription>
            {order
              ? [
                  order.table?.name ?? "No table",
                  format(new Date(order.createdAt), "PPp"),
                  order.source === "staff" && `taken by ${order.takenBy?.username ?? "staff"}`,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Loading…"}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-4">
          {isLoading || !order ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : (
            <>
              {(order.clientName || order.phone || order.note) && (
                <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
                  {order.clientName && <p><span className="text-muted-foreground">Guest:</span> {order.clientName}</p>}
                  {order.phone && (
                    <p>
                      <span className="text-muted-foreground">Phone:</span>{" "}
                      <a href={`tel:${order.phone}`} className="underline-offset-2 hover:underline">{order.phone}</a>
                    </p>
                  )}
                  {order.note && <p><span className="text-muted-foreground">Note:</span> {order.note}</p>}
                </div>
              )}

              <ul className="space-y-3">
                {order.orderItems.map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border bg-muted">
                      <Image src={fileUrl(item.product.photo)} alt="" fill sizes="56px" className="object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{item.product.name}</p>
                      <p className="text-sm text-muted-foreground tabular-nums">{item.quantity} × {formatPrice(item.price)}</p>
                    </div>
                    <p className="font-medium tabular-nums">{formatPrice(item.quantity * item.price)}</p>
                  </li>
                ))}
              </ul>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Payments</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatPrice(paid)} of {formatPrice(order.totalPrice)} paid
                  </p>
                </div>
                {order.payments.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-3 text-center text-sm text-muted-foreground">No payments yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {order.payments.map((p) => (
                      <PaymentRow
                        key={p.id}
                        payment={p}
                        canVerify={can("payments.verify")}
                        verifying={verify.isPending && verify.variables?.id === p.id}
                        onVerify={(approve) => verify.mutate({ id: p.id, approve })}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>

        {order && (
          <SheetFooter className="border-t">
            <div className="flex items-center justify-between text-base font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(order.totalPrice)}</span>
            </div>
            {pending && can("orders.manage") && (
              <>
                <Separator className="my-1" />
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => onReject(order)}>
                    <X /> Reject
                  </Button>
                  <Button onClick={() => onConfirm(order.id)} disabled={confirming}>
                    {confirming ? <Loader2 className="animate-spin" /> : <Check />} Confirm
                  </Button>
                </div>
              </>
            )}
            {payable && (
              <Button variant={pending ? "outline" : "default"} onClick={() => onPay(order)}>
                <Banknote /> Record payment
              </Button>
            )}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

function PaymentRow({
  payment: p,
  canVerify,
  verifying,
  onVerify,
}: {
  payment: Payment;
  canVerify: boolean;
  verifying: boolean;
  onVerify: (approve: boolean) => void;
}) {
  const Icon = p.method === "cash" ? Banknote : Landmark;
  return (
    <li className={cn("rounded-lg border p-3 text-sm", p.status === "pending" && "border-amber-300 bg-warning/5")}>
      <div className="flex items-start gap-3">
        <div className="rounded-md bg-muted p-2">
          <Icon className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-medium">
            <span className="tabular-nums">{formatPrice(p.amount)}</span>
            <Badge
              variant="secondary"
              className={cn(
                p.status === "verified" && "bg-success/15 text-emerald-700 dark:text-emerald-300",
                p.status === "pending" && "bg-warning/15 text-amber-700 dark:text-amber-300",
                p.status === "rejected" && "bg-destructive/10 text-destructive"
              )}
            >
              {p.status === "verified" ? "Verified" : p.status === "pending" ? "Needs review" : "Rejected"}
            </Badge>
          </p>
          <p className="text-xs text-muted-foreground">
            {p.method === "cash" ? "Cash" : p.bankAccount ? `${p.bankAccount.bankName} ••${p.bankAccount.accountNumber.slice(-4)}` : "Bank transfer"}
            {p.reference && ` · Ref ${p.reference}`} · {p.recordedBy ? `by ${p.recordedBy.username}` : "uploaded by guest"} ·{" "}
            {formatDistanceToNow(new Date(p.createdAt), { addSuffix: true })}
          </p>
        </div>
      </div>
      {p.receiptPhoto && (
        <a
          href={fileUrl(p.receiptPhoto)}
          target="_blank"
          rel="noreferrer"
          className="group relative mt-3 block aspect-[4/3] overflow-hidden rounded-md border bg-muted"
        >
          <Image src={fileUrl(p.receiptPhoto)} alt="Payment receipt" fill sizes="400px" className="object-contain" />
          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-xs opacity-0 transition-opacity group-hover:opacity-100">
            <ExternalLink className="size-3" /> Open full size
          </span>
        </a>
      )}
      {p.status === "pending" && canVerify && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="sm" variant="outline" onClick={() => onVerify(false)} disabled={verifying}>
            <X /> Reject
          </Button>
          <Button size="sm" onClick={() => onVerify(true)} disabled={verifying}>
            {verifying ? <Loader2 className="animate-spin" /> : <Check />} Verify
          </Button>
        </div>
      )}
    </li>
  );
}
