"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { Camera, ImagePlus, Upload, X } from "lucide-react";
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
  /** Show a "Take photo" button that opens the phone camera (e.g. for receipts). */
  camera?: boolean;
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
  camera = false,
}: ImageUploadProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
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

  const pick = async (raw?: File) => {
    if (!raw) return;
    if (!raw.type.startsWith("image/")) {
      setError("Please choose an image.");
      return;
    }
    setProcessing(true);
    // Large photos are downscaled and other formats (e.g. iPhone HEIC) converted to JPEG.
    const file = await shrinkImage(raw).finally(() => setProcessing(false));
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
          if (!disabled) void pick(e.dataTransfer.files?.[0]);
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
            <p className="text-sm font-medium">{camera ? "Take a photo or upload" : "Click to upload or drag & drop"}</p>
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
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {camera && (
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={() => cameraRef.current?.click()} disabled={disabled || processing}>
            <Camera /> Take photo
          </Button>
          <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={disabled || processing}>
            <Upload /> Upload file
          </Button>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={disabled}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      )}
      {processing && <p className="text-xs text-muted-foreground">Preparing image…</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

/**
 * Downscale large photos (e.g. straight from a phone camera) to at most
 * 2000px and re-encode as JPEG, so uploads stay small and fast.
 */
async function shrinkImage(file: File): Promise<File> {
  const supported = ACCEPT.split(",").includes(file.type);
  if (file.type === "image/gif" || (supported && file.size <= 1.5 * 1024 * 1024)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || (supported && blob.size >= file.size)) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
