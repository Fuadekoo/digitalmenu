"use client";

import { SafeImage as Image } from "@/components/safe-image";
import { Minus, Plus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCart, useHydrated } from "@/hooks/useCart";
import { discountedPrice, fileUrl, formatPrice } from "@/lib/utils";
import type { MenuProduct } from "@/lib/types";

export function QuantityControl({
  product,
  size = "default",
}: {
  product: MenuProduct;
  size?: "default" | "sm";
}) {
  const hydrated = useHydrated();
  const quantity = useCart((s) => s.items.find((i) => i.id === product.id)?.quantity ?? 0);
  const add = useCart((s) => s.add);
  const setQuantity = useCart((s) => s.setQuantity);
  const price = discountedPrice(product.price, product.discount);

  if (!hydrated || quantity === 0) {
    return (
      <Button
        size={size === "sm" ? "sm" : "default"}
        className="w-full"
        onClick={() => add({ id: product.id, name: product.name, price, photo: product.photo })}
      >
        <Plus /> Add
      </Button>
    );
  }

  return (
    <div className="flex w-full items-center justify-between rounded-lg bg-primary text-primary-foreground">
      <Button
        size={size === "sm" ? "icon-sm" : "icon"}
        className="shadow-none"
        onClick={() => setQuantity(product.id, quantity - 1)}
        aria-label={`Remove one ${product.name}`}
      >
        <Minus />
      </Button>
      <span className="text-sm font-semibold tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <Button
        size={size === "sm" ? "icon-sm" : "icon"}
        className="shadow-none"
        onClick={() => setQuantity(product.id, quantity + 1)}
        aria-label={`Add one ${product.name}`}
      >
        <Plus />
      </Button>
    </div>
  );
}

export function ProductCard({ product }: { product: MenuProduct }) {
  const price = discountedPrice(product.price, product.discount);
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <Image
          src={fileUrl(product.photo)}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-2 left-2 flex gap-1">
          {product.discount > 0 && <Badge className="bg-destructive text-white">−{product.discount}%</Badge>}
          {product.isFeatured && (
            <Badge variant="secondary" className="gap-1 bg-background/90">
              <Star className="fill-amber-400 text-amber-400" /> Popular
            </Badge>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex-1">
          <h3 className="line-clamp-1 font-semibold">{product.name}</h3>
          {product.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{product.description}</p>
          )}
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-primary tabular-nums">{formatPrice(price)}</span>
          {product.discount > 0 && (
            <span className="text-xs text-muted-foreground line-through tabular-nums">{formatPrice(product.price)}</span>
          )}
        </div>
        <QuantityControl product={product} size="sm" />
      </div>
    </article>
  );
}
