"use client";

import { useEffect, useState } from "react";
import { SafeImage as Image } from "@/components/safe-image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { fileUrl, cn } from "@/lib/utils";
import type { Promotion } from "@/lib/types";

export function PromotionCarousel({ promotions }: { promotions: Promotion[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = promotions.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => clearInterval(id);
  }, [count, paused]);

  if (count === 0) return null;
  const go = (i: number) => setIndex((i + count) % count);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Promotions"
      className="relative overflow-hidden rounded-2xl bg-muted"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {promotions.map((p, i) => (
          <div
            key={p.id}
            className="relative aspect-[16/9] max-h-80 w-full shrink-0 sm:aspect-[16/6] lg:aspect-[16/5]"
            aria-hidden={i !== index}
          >
            <Image
              src={fileUrl(p.photo)}
              alt={p.title ?? "Promotion"}
              fill
              priority={i === 0}
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-6">
              {p.title && <h2 className="text-lg font-bold sm:text-2xl">{p.title}</h2>}
              {p.description && <p className="mt-0.5 line-clamp-2 text-sm text-white/85">{p.description}</p>}
            </div>
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(index - 1)}
            className="absolute top-1/2 left-2 hidden -translate-y-1/2 rounded-full bg-background/70 p-1.5 backdrop-blur hover:bg-background sm:block"
            aria-label="Previous promotion"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            className="absolute top-1/2 right-2 hidden -translate-y-1/2 rounded-full bg-background/70 p-1.5 backdrop-blur hover:bg-background sm:block"
            aria-label="Next promotion"
          >
            <ChevronRight className="size-5" />
          </button>
          <div className="absolute right-4 bottom-3 flex gap-1.5">
            {promotions.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Go to promotion ${i + 1}`}
                className={cn("h-1.5 rounded-full bg-white/60 transition-all", i === index ? "w-5 bg-white" : "w-1.5")}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
