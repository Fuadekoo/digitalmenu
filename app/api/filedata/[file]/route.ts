import fs from "fs/promises";
import path from "path";
import { UPLOAD_DIR } from "@/lib/api/upload";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

const json = (message: string, status: number) =>
  Response.json({ error: { message } }, { status });

/** GET /api/filedata/:file — serves uploaded images from /filedata */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> }
) {
  const filename = decodeURIComponent((await params).file ?? "");
  if (!filename || filename !== path.basename(filename) || filename.includes("..")) {
    return json("Invalid filename", 400);
  }

  // Older uploads were stored without a reliable extension; default to JPEG.
  const mime = MIME_TYPES[path.extname(filename).toLowerCase()] ?? "image/jpeg";

  try {
    const buffer = await fs.readFile(path.join(UPLOAD_DIR, filename));
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": mime,
        "Content-Length": buffer.length.toString(),
        // Filenames are random UUIDs and never reused, so they can be cached forever.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
      return json("File not found", 404);
    }
    console.error("Error serving file:", error);
    return json("Internal server error", 500);
  }
}
