"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * next/image that shows a neutral placeholder instead of a broken-image icon
 * when the file is missing (e.g. seed data pointing at images that don't exist).
 */
export function SafeImage({ className, alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !props.src) {
    return (
      <span
        role="img"
        aria-label={alt}
        className={cn(
          "flex items-center justify-center bg-muted text-muted-foreground/50",
          props.fill ? "absolute inset-0" : "",
          className
        )}
      >
        <ImageOff className="size-1/4 max-h-8 max-w-8 min-h-4 min-w-4" />
      </span>
    );
  }

  return <Image {...props} alt={alt} className={className} onError={() => setFailed(true)} />;
}
