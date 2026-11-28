import "server-only";
import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { badRequest } from "./http";
import { MAX_UPLOAD_BYTES } from "@/lib/constants";

export const UPLOAD_DIR = path.resolve(process.cwd(), "filedata");

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

/** Validate and persist an uploaded image. Returns the stored file name. */
export async function saveImage(file: File) {
  const ext = EXTENSIONS[file.type];
  if (!ext) throw badRequest("Only JPG, PNG, WEBP or GIF images are allowed");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw badRequest(
      `Image must be smaller than ${MAX_UPLOAD_BYTES / 1024 / 1024}MB`
    );
  }
  const name = `${randomUUID()}${ext}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(
    path.join(UPLOAD_DIR, name),
    Buffer.from(await file.arrayBuffer())
  );
  return name;
}

/** Best-effort removal of a previously stored file. */
export async function removeImage(name?: string | null) {
  if (!name || name.includes("/") || name.includes("\\") || name.includes(".."))
    return;
  await fs.unlink(path.join(UPLOAD_DIR, name)).catch(() => undefined);
}
