"use client";

import { useState } from "react";
import { SafeImage as Image } from "@/components/safe-image";
import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useApiMutation } from "@/hooks/use-api";
import { cartTotals, useCart, useHydrated } from "@/hooks/useCart";
import { api } from "@/lib/api-client";
import { fileUrl, formatPrice, shortCode } from "@/lib/utils";

/** Floating cart bar + checkout sheet. */
export function CartSheet() {
  const hydrated = useHydrated();
  const { lang, passcode, tid } = useParams<{ lang: string; passcode: string; tid: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const items = useCart((s) => s.items);
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const { count, total } = cartTotals(items);

  const placeOrder = useApiMutation(
    () =>
      api.post<{ orderCode: string }>("/api/orders", {
        passcode,
        tableId: tid,
        items: items.map((i) => ({ productId: i.id, quantity: i.quantity })),
      }),
    {
      onSuccess: (order) => {
        clear();
        setOpen(false);
        qc.invalidateQueries({ queryKey: ["my-orders"] });
        toast.success(`Order ${shortCode(order.orderCode)} sent to the kitchen`, {
          description: "We'll let you know as soon as it's confirmed.",
        });
        router.push(`/${lang}/${passcode}/${tid}/myOrders`);
      },
    }
  );

  if (!hydrated || count === 0) return null;

  return (
    <>
      <div className="fixed inset-x-0 bottom-20 z-40 px-4 md:bottom-6">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mx-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-foreground px-4 py-3 text-background shadow-xl transition-transform animate-in slide-in-from-bottom-6 active:scale-[0.98]"
        >
          <span className="relative">
            <ShoppingBag className="size-5" />
            <span className="absolute -top-2 -right-2.5 flex size-4.5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {count}
            </span>
          </span>
          <span className="flex-1 text-left text-sm font-medium">View order</span>
          <span className="font-semibold tabular-nums">{formatPrice(total)}</span>
        </button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto max-h-[88dvh] w-full max-w-lg gap-0 rounded-t-2xl">
          <SheetHeader className="border-b">
            <SheetTitle>Your order</SheetTitle>
            <SheetDescription>
              {count} item{count === 1 ? "" : "s"} · review before sending to the kitchen
            </SheetDescription>
          </SheetHeader>

          <ul className="flex-1 space-y-4 overflow-y-auto p-4">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                  <Image src={fileUrl(item.photo)} alt="" fill sizes="64px" className="object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">{formatPrice(item.price)}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Button variant="outline" size="icon-xs" onClick={() => setQuantity(item.id, item.quantity - 1)} aria-label="Decrease">
                      <Minus />
                    </Button>
                    <span className="w-5 text-center text-sm font-medium tabular-nums">{item.quantity}</span>
                    <Button variant="outline" size="icon-xs" onClick={() => setQuantity(item.id, item.quantity + 1)} aria-label="Increase">
                      <Plus />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="font-semibold tabular-nums">{formatPrice(item.price * item.quantity)}</span>
                  <Button variant="ghost" size="icon-xs" onClick={() => remove(item.id)} aria-label={`Remove ${item.name}`}>
                    <Trash2 className="text-muted-foreground" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          <SheetFooter className="border-t">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatPrice(total)}</span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{formatPrice(total)}</span>
              </div>
              <p className="pt-1 text-xs text-muted-foreground">Pay at the table once your order is served.</p>
            </div>
            <Button size="lg" className="h-11 w-full text-base" onClick={() => placeOrder.mutate(undefined)} disabled={placeOrder.isPending}>
              {placeOrder.isPending && <Loader2 className="animate-spin" />}
              Place order
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
