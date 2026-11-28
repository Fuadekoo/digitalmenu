"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAX_UPLOAD_BYTES } from "@/lib/constants";

interface ImageUploadProps {
  /** Existing image URL (edit mode). */
  currentUrl?: string | null;
  value: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  aspect?: "square" | "wide";
}

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

export function ImageUpload({
  currentUrl,
  value,
  onChange,
  disabled,
  invalid,
  className,
  aspect = "square",
}: ImageUploadProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!value) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const pick = (file?: File) => {
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      setError("Please choose a JPG, PNG, WEBP or GIF image.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`Image must be smaller than ${MAX_UPLOAD_BYTES / 1024 / 1024}MB.`);
      return;
    }
    setError(null);
    onChange(file);
  };

  const shown = preview ?? currentUrl ?? null;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) pick(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "group relative flex w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-muted/30 transition-colors",
          aspect === "square" ? "aspect-[4/3]" : "aspect-[16/7]",
          dragging && "border-primary bg-accent",
          (invalid || error) && "border-destructive/60",
          disabled && "opacity-60"
        )}
      >
        {shown ? (
          <>
            <Image src={shown} alt="Preview" fill unoptimized className="object-cover" />
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <Button type="button" size="sm" variant="secondary" onClick={() => inputRef.current?.click()} disabled={disabled}>
                <ImagePlus /> Replace
              </Button>
              {value && (
                <Button type="button" size="sm" variant="secondary" onClick={() => onChange(null)} disabled={disabled}>
                  <X /> Undo
                </Button>
              )}
            </div>
          </>
        ) : (
          <label
            htmlFor={id}
            className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 p-4 text-center"
          >
            <div className="rounded-full bg-background p-3 shadow-sm">
              <ImagePlus className="size-5 text-primary" />
            </div>
            <p className="text-sm font-medium">Click to upload or drag & drop</p>
            <p className="text-xs text-muted-foreground">JPG, PNG, WEBP or GIF · up to 5MB</p>
          </label>
        )}
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
