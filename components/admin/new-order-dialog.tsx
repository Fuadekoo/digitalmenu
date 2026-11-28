"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import { SafeImage as Image } from "@/components/safe-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useApiMutation } from "@/hooks/use-api";
import { api } from "@/lib/api-client";
import { cn, discountedPrice, fileUrl, formatPrice, shortCode } from "@/lib/utils";
import type { MenuData, OrderDetail } from "@/lib/types";

type TableOption = { id: string; name: string; tNumber: number; roomNumber: string | null };

/** Staff take an order for a guest (e.g. someone without a phone). */
export function NewOrderDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (order: OrderDetail) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        {open && <NewOrderForm onDone={() => onOpenChange(false)} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  );
}

function NewOrderForm({ onDone, onCreated }: { onDone: () => void; onCreated?: (order: OrderDetail) => void }) {
  const tables = useQuery({
    queryKey: ["tables", "options"],
    queryFn: () => api.get<TableOption[]>("/api/admin/tables", { options: true }),
  });
  const menu = useQuery({ queryKey: ["menu"], queryFn: () => api.get<MenuData>("/api/menu") });

  const [tableId, setTableId] = useState<string>("");
  const [clientName, setClientName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});

  const products = useMemo(() => menu.data?.products ?? [], [menu.data]);
  const term = search.trim().toLowerCase();
  const visible = products.filter(
    (p) => (!category || p.categoryId === category) && (!term || p.name.toLowerCase().includes(term))
  );
  const lines = products
    .filter((p) => cart[p.id])
    .map((p) => ({ product: p, quantity: cart[p.id], unit: discountedPrice(p.price, p.discount) }));
  const total = lines.reduce((s, l) => s + l.unit * l.quantity, 0);
  const count = lines.reduce((s, l) => s + l.quantity, 0);

  const setQty = (id: string, qty: number) =>
    setCart((c) => {
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(qty, 99);
      return next;
    });

  // Default to the only table when a waiter has exactly one.
  if (!tableId && tables.data?.length === 1) setTableId(tables.data[0].id);

  const create = useApiMutation(
    () =>
      api.post<OrderDetail>("/api/admin/orders", {
        tableId,
        clientName: clientName || undefined,
        phone: phone || undefined,
        note: note || undefined,
        items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      }),
    {
      success: (o) => `Order ${shortCode(o.orderCode)} created`,
      invalidate: ["orders", "dashboard"],
      onSuccess: (o) => {
        onCreated?.(o);
        onDone();
      },
    }
  );

  return (
    <>
      <DialogHeader className="border-b p-4 pr-12">
        <DialogTitle>New order</DialogTitle>
        <DialogDescription>Take an order for a guest — no phone needed.</DialogDescription>
      </DialogHeader>

      <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[1fr_300px] md:overflow-hidden">
        {/* Menu */}
        <div className="flex flex-col gap-3 p-4 md:min-h-0 md:overflow-y-auto">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the menu…" className="pl-8" />
          </div>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {[{ id: null, cname: "All" }, ...(menu.data?.categories ?? [])].map((c) => (
              <button
                key={c.id ?? "all"}
                type="button"
                onClick={() => setCategory(c.id)}
                className={cn(
                  "h-8 shrink-0 rounded-full border px-3 text-sm",
                  category === c.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
                )}
              >
                {c.cname}
              </button>
            ))}
          </div>
          {menu.isLoading ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {visible.map((p) => {
                const qty = cart[p.id] ?? 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setQty(p.id, qty + 1)}
                    className={cn(
                      "relative flex flex-col overflow-hidden rounded-xl border text-left transition-colors hover:border-primary/50",
                      qty > 0 && "border-primary ring-1 ring-primary"
                    )}
                  >
                    <div className="relative aspect-[4/3] bg-muted">
                      <Image src={fileUrl(p.photo)} alt="" fill sizes="160px" className="object-cover" />
                      {qty > 0 && (
                        <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                          {qty}
                        </span>
                      )}
                    </div>
                    <div className="p-2">
                      <p className="line-clamp-1 text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">{formatPrice(discountedPrice(p.price, p.discount))}</p>
                    </div>
                  </button>
                );
              })}
              {visible.length === 0 && <p className="col-span-full py-8 text-center text-sm text-muted-foreground">No matching items.</p>}
            </div>
          )}
        </div>

        {/* Order */}
        <div className="flex flex-col gap-4 border-t bg-muted/30 p-4 md:min-h-0 md:overflow-y-auto md:border-t-0 md:border-l">
          <Field>
            <FieldLabel>Table</FieldLabel>
            <Select value={tableId} onValueChange={setTableId} disabled={tables.isLoading}>
              <SelectTrigger className="w-full bg-background">
                <SelectValue placeholder={tables.data?.length === 0 ? "No tables assigned to you" : "Choose a table"} />
              </SelectTrigger>
              <SelectContent>
                {tables.data?.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name} · #{t.tNumber}
                    {t.roomNumber && <span className="text-muted-foreground"> · {t.roomNumber}</span>}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field>
              <FieldLabel htmlFor="clientName">Guest name</FieldLabel>
              <Input id="clientName" className="bg-background" placeholder="Optional" value={clientName} onChange={(e) => setClientName(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="guestPhone">Phone</FieldLabel>
              <Input id="guestPhone" className="bg-background" type="tel" inputMode="tel" placeholder="Optional" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Items {count > 0 && <span className="text-muted-foreground">({count})</span>}</p>
            {lines.length === 0 ? (
              <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed bg-background py-6 text-center text-sm text-muted-foreground">
                <ShoppingBag className="size-5" />
                Tap menu items to add them
              </div>
            ) : (
              <ul className="space-y-2">
                {lines.map((l) => (
                  <li key={l.product.id} className="flex items-center gap-2 rounded-lg bg-background p-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{l.product.name}</span>
                    <Button type="button" variant="outline" size="icon-xs" onClick={() => setQty(l.product.id, l.quantity - 1)} aria-label="Decrease">
                      <Minus />
                    </Button>
                    <span className="w-5 text-center tabular-nums">{l.quantity}</span>
                    <Button type="button" variant="outline" size="icon-xs" onClick={() => setQty(l.product.id, l.quantity + 1)} aria-label="Increase">
                      <Plus />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-xs" onClick={() => setQty(l.product.id, 0)} aria-label="Remove">
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Field>
            <FieldLabel htmlFor="note">Note for the kitchen</FieldLabel>
            <Textarea id="note" rows={2} className="bg-background" placeholder="e.g. no onions" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t bg-muted/30 p-4">
        <p className="text-base font-semibold tabular-nums">Total {formatPrice(total)}</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone} disabled={create.isPending}>
            Cancel
          </Button>
          <Button onClick={() => create.mutate(undefined)} disabled={!tableId || lines.length === 0 || create.isPending}>
            {create.isPending && <Loader2 className="animate-spin" />}
            Place order
          </Button>
        </div>
      </div>
    </>
  );
}
