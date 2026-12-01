import "server-only";

import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";
import sharp from "sharp";

/**
 * Storage abstraction for product images.
 * Local disk driver persists uploads under public/uploads and serves
 * them at /uploads; add new drivers by implementing the same interface.
 */

/** Image processor applied to uploads before persisting. */
export type ImageProcessor = (
  data: Buffer,
  mimeType: string
) => Promise<{ buffer: Buffer; ext: string }>;

export interface StorageDriver {
  /** Persist a buffer and return its public URL path. */
  save(data: Buffer, originalName: string, mimeType: string, process?: ImageProcessor): Promise<string>;
  /** Delete a stored object by URL path (best-effort). */
  remove(url: string): Promise<void>;
}

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

/** Max dimension for uploaded product images (longer edge). */
const MAX_DIMENSION = 2000;

/**
 * Normalize an upload: resize to max 2000px on the longer edge and
 * convert to WebP (except GIF/AVIF, which keep their animated/own format).
 * Returns the processed buffer and its final extension.
 */
export async function processImage(
  data: Buffer,
  mimeType: string
): Promise<{ buffer: Buffer; ext: string }> {
  const ext = IMAGE_TYPES[mimeType] ?? "bin";
  if (mimeType === "image/gif" || mimeType === "image/avif") {
    return { buffer: data, ext };
  }
  const buffer = await sharp(data)
    .rotate() // respect EXIF orientation
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  return { buffer, ext: "webp" };
}

function safeName(originalName: string, ext: string): string {
  // strip any path components and unsafe characters; keep it ASCII-safe
  const base = path
    .basename(originalName)
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .replace(/[^\w-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .toLowerCase();
  const unique = `${Date.now()}-${randomBytes(6).toString("hex")}`;
  return `${unique}-${base || "image"}.${ext}`;
}

// --- Local disk driver (development) ---

class LocalDiskDriver implements StorageDriver {
  constructor(private readonly baseDir: string, private readonly urlPrefix: string) {}

  async save(data: Buffer, originalName: string, mimeType: string, processImageFn: ImageProcessor = processImage): Promise<string> {
    const { buffer, ext } = await processImageFn(data, mimeType);
    const name = safeName(originalName, ext);
    const dir = path.join(process.cwd(), this.baseDir);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), buffer);
    return `${this.urlPrefix}/${name}`;
  }

  async remove(url: string): Promise<void> {
    if (!url.startsWith(this.urlPrefix)) return;
    const name = url.slice(this.urlPrefix.length + 1);
    // basic path-traversal guard
    if (!name || name.includes("/") || name.includes("\\")) return;
    try {
      await unlink(path.join(process.cwd(), this.baseDir, name));
    } catch {
      // ignore missing files
    }
  }
}

/** Driver selection: local disk. */
export function getStorage(): StorageDriver {
  return new LocalDiskDriver("public/uploads", "/uploads");
}

/**
 * Process a gallery upload: square 800x800 center crop, converted to WebP.
 */
export async function processGalleryImage(data: Buffer): Promise<{ buffer: Buffer; ext: string }> {
  const buffer = await sharp(data)
    .rotate() // respect EXIF orientation
    .resize({ width: 800, height: 800, fit: "cover", position: "centre" })
    .webp({ quality: 82 })
    .toBuffer();
  return { buffer, ext: "webp" };
}

/** Validate an uploaded file is an image we accept, and under 8 MB. */
export function validateImageFile(
  name: string,
  mimeType: string,
  size: number
): string | null {
  if (!IMAGE_TYPES[mimeType]) return "فرمت تصویر پشتیبانی نمی‌شود (jpg، png، webp، gif، avif).";
  if (size > 8 * 1024 * 1024) return "حجم تصویر باید کمتر از ۸ مگابایت باشد.";
  if (!name) return "نام فایل نامعتبر است.";
  return null;
}
