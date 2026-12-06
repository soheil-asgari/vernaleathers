import "server-only";

import sharp from "sharp";

/**
 * Optional product-image background removal using @imgly/background-removal-node
 * (fully local ONNX model — no external API, works offline).
 *
 * Pipeline per image: downscale to max 1600px → remove background →
 * composite the cut-out centred on a square canvas of the chosen background
 * color with 5% padding → WebP.
 *
 * Images are processed strictly one at a time (concurrency 1) through a
 * shared promise queue to bound memory usage on the small deploy box.
 */

export type BgColor = "white" | "gray" | "black";

const BG_COLORS: Record<BgColor, { r: number; g: number; b: number; alpha: number }> = {
  white: { r: 255, g: 255, b: 255, alpha: 1 },
  gray: { r: 229, g: 229, b: 229, alpha: 1 }, // light gray
  black: { r: 30, g: 30, b: 30, alpha: 1 }, // soft black (#1E1E1E)
};

/** Max dimension before feeding the model (keeps inference fast). */
const MAX_DIMENSION = 1600;

export function isValidBgColor(v: unknown): v is BgColor {
  return v === "white" || v === "gray" || v === "black";
}

// --- Concurrency-1 queue ---

let queueTail: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const next = queueTail.then(fn, fn);
  queueTail = next.catch(() => undefined);
  return next;
}

// --- Processing ---

/** Full pipeline for one image; must be called through the queue. */
async function processOne(data: Buffer, color: BgColor): Promise<Buffer> {
  const { removeBackground } = await import("@imgly/background-removal-node");

  // 1) Downscale to max 1600px on the longer edge (respect EXIF rotation).
  const resized = await sharp(data)
    .rotate()
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();

  // 2) Local-model background removal → RGBA PNG with alpha cut-out.
  const cutoutBlob = await removeBackground(new Blob([new Uint8Array(resized)], { type: "image/png" }), {
    output: { format: "image/png" },
  });
  const cutout = Buffer.from(await cutoutBlob.arrayBuffer());
  const meta = await sharp(cutout).metadata();
  const w = meta.width ?? MAX_DIMENSION;
  const h = meta.height ?? MAX_DIMENSION;

  // 3) Centre on a square canvas of the chosen color with 5% padding.
  const side = Math.ceil(Math.max(w, h) * 1.1);
  const canvas = await sharp(cutout)
    .extend({
      top: Math.ceil((side - h) / 2),
      bottom: Math.ceil((side - h) / 2),
      left: Math.ceil((side - w) / 2),
      right: Math.ceil((side - w) / 2),
      background: BG_COLORS[color],
    })
    .png()
    .toBuffer();

  // Flatten onto an opaque background so the output has no alpha channel.
  return sharp(canvas)
    .flatten({ background: BG_COLORS[color] })
    .webp({ quality: 82 })
    .toBuffer();
}

/**
 * Queue one image for background removal. Resolves with the final WebP buffer.
 */
export function removeProductImageBackground(data: Buffer, color: BgColor): Promise<Buffer> {
  return enqueue(() => processOne(data, color));
}
