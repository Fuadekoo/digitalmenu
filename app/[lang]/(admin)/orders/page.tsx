"use client";

import { useState } from "react";
import { SafeImage as Image } from "@/components/safe-image";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { Check, Eye, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, useTableState, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { OrderStatusBadge } from "@/components/status-badge";
import { useApiMutation, usePaginatedList } from "@/hooks/use-api";
import { api } from "@/lib/api-client";
import { fileUrl, formatPrice, shortCode } from "@/lib/utils";
import type { OrderDetail, OrderSummary } from "@/lib/types";

const KEY = "orders";
type StatusFilter = "all" | "pending" | "confirmed" | "rejected";

export default function OrdersPage() {
  const table = useTableState();
  const [status, setStatus] = useState<StatusFilter>("pending");
  const params = { ...table.params, status: status === "all" ? undefined : status };
  const { data, isLoading, isFetching } = usePaginatedList<OrderSummary>(KEY, "/api/admin/orders", params);

  const [viewing, setViewing] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<OrderSummary | null>(null);

  const confirm = useApiMutation((id: string) => api.post(`/api/admin/orders/${id}/confirm`), {
    success: "Order confirmed — the guest has been notified",
    invalidate: [KEY, "dashboard", "order"],
  });
  const reject = useApiMutation((id: string) => api.post(`/api/admin/orders/${id}/reject`), {
    success: "Order rejected",
    invalidate: [KEY, "dashboard", "order"],
    onSuccess: () => setRejecting(null),
  });

  const columns: Column<OrderSummary>[] = [
    {
      key: "order",
      header: "Order",
      cell: (o) => (
        <div>
          <p className="font-mono font-medium">{shortCode(o.orderCode)}</p>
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
              {[o.table.roomNumber, o.table.waiter?.name && `Waiter: ${o.table.waiter.name}`].filter(Boolean).join(" · ") || "—"}
            </p>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "items",
      header: "Items",
      className: "hidden md:table-cell",
      cell: (o) => <span className="tabular-nums">{o._count.orderItems}</span>,
    },
    {
      key: "total",
      header: "Total",
      cell: (o) => <span className="font-medium tabular-nums">{formatPrice(o.totalPrice)}</span>,
    },
    { key: "status", header: "Status", cell: (o) => <OrderStatusBadge status={o.status} /> },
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
            {pending && (
              <>
                <Button variant="outline" size="sm" onClick={() => setRejecting(o)} disabled={busy}>
                  <X /> <span className="md:max-lg:hidden">Reject</span>
                </Button>
                <Button size="sm" onClick={() => confirm.mutate(o.id)} disabled={busy}>
                  {confirm.isPending && confirm.variables === o.id ? <Loader2 className="animate-spin" /> : <Check />}
                  <span className="md:max-lg:hidden">Confirm</span>
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Orders" description="Confirm incoming orders — guests are notified instantly." />

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(o) => o.id}
        pagination={data?.pagination}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search by code, table name or number…"
        emptyTitle={status === "pending" ? "No pending orders" : "No orders"}
        emptyDescription={status === "pending" ? "New orders will appear here in real time." : "Orders placed by guests will appear here."}
        toolbar={
          <Tabs
            value={status}
            onValueChange={(v) => {
              setStatus(v as StatusFilter);
              table.onPageChange(1);
            }}
          >
            <TabsList className="max-w-full overflow-x-auto max-sm:w-full">
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="confirmed">Confirmed</TabsTrigger>
              <TabsTrigger value="rejected">Rejected</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
        }
        {...table}
      />

      <OrderSheet
        orderId={viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        onConfirm={(id) => confirm.mutate(id)}
        onReject={(order) => setRejecting(order)}
        confirming={confirm.isPending}
      />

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
  confirming,
}: {
  orderId: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (id: string) => void;
  onReject: (order: OrderSummary) => void;
  confirming: boolean;
}) {
  const { data: order, isLoading } = useQuery({
    queryKey: ["order", orderId],
    enabled: !!orderId,
    queryFn: () => api.get<OrderDetail>(`/api/admin/orders/${orderId}`),
  });
  const pending = order?.status.toLowerCase() === "pending";

  return (
    <Sheet open={!!orderId} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle className="flex items-center gap-2">
            Order {order ? shortCode(order.orderCode) : ""}
            {order && <OrderStatusBadge status={order.status} />}
          </SheetTitle>
          <SheetDescription>
            {order ? `${order.table?.name ?? "No table"} · ${format(new Date(order.createdAt), "PPp")}` : "Loading…"}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-4">
          {isLoading || !order ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : (
            <ul className="space-y-3">
              {order.orderItems.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border bg-muted">
                    <Image src={fileUrl(item.product.photo)} alt="" fill sizes="56px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.product.name}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {item.quantity} × {formatPrice(item.price)}
                    </p>
                  </div>
                  <p className="font-medium tabular-nums">{formatPrice(item.quantity * item.price)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {order && (
          <SheetFooter className="border-t">
            <div className="flex items-center justify-between text-base font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(order.totalPrice)}</span>
            </div>
            {pending && (
              <>
                <Separator className="my-1" />
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    onClick={() =>
                      onReject({
                        id: order.id,
                        orderCode: order.orderCode,
                        status: order.status,
                        totalPrice: order.totalPrice,
                        guestId: null,
                        createdAt: order.createdAt,
                        table: null,
                        _count: { orderItems: order.orderItems.length },
                      })
                    }
                  >
                    <X /> Reject
                  </Button>
                  <Button onClick={() => onConfirm(order.id)} disabled={confirming}>
                    {confirming ? <Loader2 className="animate-spin" /> : <Check />} Confirm
                  </Button>
                </div>
              </>
            )}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
