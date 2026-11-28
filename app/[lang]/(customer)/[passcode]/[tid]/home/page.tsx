"use client";

import { useMemo, useState } from "react";
import { SafeImage as Image } from "@/components/safe-image";
import { useQuery } from "@tanstack/react-query";
import { Search, SearchX, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { CartSheet } from "@/components/customer/cart-sheet";
import { ProductCard } from "@/components/customer/product-card";
import { PromotionCarousel } from "@/components/customer/promotion-carousel";
import { api, errorMessage } from "@/lib/api-client";
import { cn, fileUrl } from "@/lib/utils";
import type { MenuData } from "@/lib/types";

export default function MenuPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["menu"],
    queryFn: () => api.get<MenuData>("/api/menu"),
    staleTime: 60_000,
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);

  const products = useMemo(() => data?.products ?? [], [data]);
  const term = search.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      products.filter(
        (p) =>
          (!category || p.categoryId === category) &&
          (!term || p.name.toLowerCase().includes(term) || p.description?.toLowerCase().includes(term))
      ),
    [products, category, term]
  );
  const offers = useMemo(() => products.filter((p) => p.discount > 0), [products]);
  const browsing = !term && !category;
  const categoriesWithItems = (data?.categories ?? []).filter((c) => products.some((p) => p.categoryId === c.id));

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-24 text-center">
        <p className="font-medium">We couldn&apos;t load the menu</p>
        <p className="text-sm text-muted-foreground">{errorMessage(error)}</p>
        <Button onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 px-4 pt-4">
      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search dishes and drinks…"
          className="h-11 rounded-xl bg-background pr-10 pl-10 text-base shadow-xs md:text-sm"
          aria-label="Search the menu"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
            aria-label="Clear search"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Promotions */}
      {isLoading ? (
        <Skeleton className="aspect-[16/9] max-h-80 w-full rounded-2xl sm:aspect-[16/6] lg:aspect-[16/5]" />
      ) : (
        browsing && <PromotionCarousel promotions={data?.promotions ?? []} />
      )}

      {/* Categories */}
      <section aria-label="Categories" className="-mx-4">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-28 shrink-0 rounded-full" />)
          ) : (
            <>
              <CategoryChip active={!category} onClick={() => setCategory(null)} label="All" />
              {categoriesWithItems.map((c) => (
                <CategoryChip
                  key={c.id}
                  active={category === c.id}
                  onClick={() => setCategory(category === c.id ? null : c.id)}
                  label={c.cname}
                  photo={c.photo}
                />
              ))}
            </>
          )}
        </div>
      </section>

      {/* Special offers */}
      {browsing && offers.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Sparkles className="size-4 text-primary" /> Special offers
          </h2>
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {offers.map((p) => (
              <div key={p.id} className="w-44 shrink-0 snap-start sm:w-52">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Products */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          {term ? `Results for "${search.trim()}"` : category ? data?.categories.find((c) => c.id === category)?.cname : "Full menu"}
          {!isLoading && <span className="ml-2 text-sm font-normal text-muted-foreground">{filtered.length}</span>}
        </h2>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2 rounded-2xl border bg-card p-0">
                <Skeleton className="aspect-[4/3] rounded-b-none rounded-t-2xl" />
                <div className="space-y-2 p-3">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed bg-background py-14 text-center">
            <SearchX className="size-6 text-muted-foreground" />
            <p className="font-medium">Nothing found</p>
            <p className="text-sm text-muted-foreground">Try another search or category.</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                setSearch("");
                setCategory(null);
              }}
            >
              Show full menu
            </Button>
          </div>
        )}
      </section>

      <CartSheet />
    </div>
  );
}

function CategoryChip({
  label,
  photo,
  active,
  onClick,
}: {
  label: string;
  photo?: string | null;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex h-10 shrink-0 items-center gap-2 rounded-full border pr-4 text-sm font-medium transition-colors",
        photo ? "pl-1" : "pl-4",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-background text-foreground hover:bg-muted"
      )}
    >
      {photo && (
        <span className="relative size-8 overflow-hidden rounded-full bg-muted">
          <Image src={fileUrl(photo)} alt="" fill sizes="32px" className="object-cover" />
        </span>
      )}
      {label}
    </button>
  );
}
