import "server-only";

import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { getEnv } from "./env";

/**
 * Storage abstraction for product images.
 * Drivers: local disk (dev) and Supabase Storage (staging/production).
 * Switch via STORAGE_DRIVER env var; add new drivers by implementing
 * the same interface.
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

// --- Supabase Storage driver ---

export const SUPABASE_PRODUCTS_BUCKET = "products";
export const SUPABASE_IMPORTS_BUCKET = "imports";

let supabaseClient: SupabaseClient | null = null;

/** Server-only Supabase client using the secret key. Never import from client code. */
function getSupabaseClient(): SupabaseClient {
  if (supabaseClient) return supabaseClient;
  const env = getEnv();
  supabaseClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseClient;
}

class SupabaseDriver implements StorageDriver {
  constructor(private readonly bucket: string) {}

  private objectUrl(objectPath: string): string {
    const env = getEnv();
    return `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${this.bucket}/${objectPath}`;
  }

  /** Extract the object path from a public URL of this bucket, or null. */
  private pathFromUrl(url: string): string | null {
    const marker = `/storage/v1/object/public/${this.bucket}/`;
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    return url.slice(idx + marker.length);
  }

  async save(data: Buffer, originalName: string, _mimeType: string, processImageFn: ImageProcessor = processImage): Promise<string> {
    const { buffer, ext } = await processImageFn(data, _mimeType);
    const name = safeName(originalName, ext);
    const client = getSupabaseClient();
    const { error } = await client.storage.from(this.bucket).upload(name, buffer, {
      contentType: ext === "webp" ? "image/webp" : _mimeType,
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) throw new Error(`آپلود تصویر ناموفق بود: ${error.message}`);
    return this.objectUrl(name);
  }

  async remove(url: string): Promise<void> {
    const objectPath = this.pathFromUrl(url);
    if (!objectPath) return;
    try {
      const client = getSupabaseClient();
      await client.storage.from(this.bucket).remove([objectPath]);
    } catch {
      // best-effort
    }
  }
}

/** Driver selection: local disk for dev, Supabase Storage for staging/prod. */
export function getStorage(): StorageDriver {
  const env = getEnv();
  if (env.STORAGE_DRIVER === "supabase") return new SupabaseDriver(SUPABASE_PRODUCTS_BUCKET);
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
