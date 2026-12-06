import "server-only";

import { spawn } from "node:child_process";
import { constants as fsConstants, existsSync } from "node:fs";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";

/**
 * Optional product-image background removal using @imgly/background-removal-node
 * (fully local ONNX model — no external API, works offline).
 *
 * The imgly package bundles its OWN sharp/libvips build (0.32.x) which is
 * binary-incompatible with the project's sharp (0.35.x). Loading both in the
 * same Node process makes libvips abort with GLib-GObject-CRITICAL errors.
 * Therefore inference runs in a FORKED CHILD PROCESS (child_process.spawn of
 * a small standalone CJS script) that only imports @imgly/background-removal-node;
 * the image is handed over via a temp file and the RGBA cut-out comes back via
 * a temp file. All compositing/encoding with the project's sharp happens here
 * in the main process.
 *
 * Pipeline per image: downscale to max 1600px (main process) → remove
 * background (child process) → composite the cut-out centred on a square
 * canvas of the chosen background color with 5% padding → WebP (main process).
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

/** Hard limit for the child process; a hung inference must not block the queue. */
const CHILD_TIMEOUT_MS = 90_000;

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

// --- Child-process bootstrap script ---

/**
 * The child script only `require`s the imgly entry resolved by the MAIN
 * process. Resolving there (instead of letting the child resolve
 * "@imgly/background-removal-node" from the script's own location) works in
 * both environments without extra deploy plumbing:
 *  - dev:     node_modules at the repo root
 *  - standalone (linux-x64): @imgly is in serverExternalPackages, so Next
 *    traces it into .next/standalone/node_modules next to server.js — and
 *    createRequire(import.meta.url) inside the bundled server chunk resolves
 *    against that tree.
 * The script file is written next to the temp images at call time, so nothing
 * extra has to be copied into the release.
 */
function childScriptSource(): string {
  return `
"use strict";
const fs = require("node:fs");
const [, , inputPath, outputPath] = process.argv;
(async () => {
  try {
    const mod = require(process.env.IMGLY_ENTRY);
    const removeBackground = mod.removeBackground ?? mod.default?.removeBackground;
    if (typeof removeBackground !== "function") throw new Error("removeBackground not found in " + process.env.IMGLY_ENTRY);
    const input = fs.readFileSync(inputPath);
    const blob = await removeBackground(new Blob([new Uint8Array(input)], { type: "image/png" }), {
      output: { format: "image/png" },
    });
    fs.writeFileSync(outputPath, Buffer.from(await blob.arrayBuffer()));
    process.exit(0);
  } catch (err) {
    console.error(err && err.stack ? err.stack : String(err));
    process.exit(1);
  }
})();
`;
}

/** Resolve the imgly package entry from the main process's module tree. */
function resolveImglyEntry(): string {
  // createRequire(import.meta.url) cannot be used here: webpack rewrites
  // `import.meta.url` (and any createRequire string) inside Next's server
  // bundle, producing a path that does not exist. Instead resolve against
  // process.cwd(), which is the repo root in dev and the standalone dir
  // (…/current/server) in production — node_modules sits directly there in
  // both (Next traces serverExternalPackages into standalone/node_modules).
  const candidates = [
    path.join(process.cwd(), "node_modules", "@imgly", "background-removal-node", "dist", "index.cjs"),
    path.join(process.cwd(), "node_modules", "@imgly", "background-removal-node"),
  ];
  const entry = candidates.find((c) => existsSync(c));
  if (!entry) {
    throw new Error(
      `حذف پس‌زمینه در دسترس نیست: @imgly/background-removal-node در ${process.cwd()}/node_modules پیدا نشد.`
    );
  }
  return entry;
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Spawn the child with a 90s timeout. On timeout the process is killed
 * (SIGTERM, then SIGKILL after a short grace period) and the promise rejects
 * with a Persian error message.
 */
function runInferenceChild(imglyEntry: string, scriptPath: string, inputPath: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, inputPath, outputPath], {
      stdio: ["ignore", "ignore", "pipe"],
      env: { ...process.env, IMGLY_ENTRY: imglyEntry },
    });

    let stderr = "";
    // full stderr is always logged to the server log (never shown in the UI);
    // only the first line goes into the Persian error detail
    let settled = false;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 2_000).unref();
    }, CHILD_TIMEOUT_MS);
    timer.unref();

    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    const finish = (fn: () => void) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        fn();
      }
    };

    child.on("error", (err) =>
      finish(() => reject(new Error(`حذف پس‌زمینه ناموفق بود (اجرای فرایند جدا): ${err.message}`)))
    );

    child.on("close", (code) => {
      finish(() => {
        if (timedOut) {
          console.error("[bg-remove] child timed out; full stderr:\n" + stderr);
          reject(new Error("حذف پس‌زمینه بیش از حد طول کشید (۹۰ ثانیه) و متوقف شد. دوباره تلاش کنید."));
        } else if (code === 0) {
          resolve();
        } else {
          console.error(`[bg-remove] child exited with code ${code}; full stderr:\n${stderr || "(empty)"}`);
          const first = stderr.trim().split("\n")[0] ?? "";
          reject(new Error(`حذف پس‌زمینه ناموفق بود (کد خروج ${code}).${first ? ` جزئیات: ${first.slice(0, 300)}` : ""}`));
        }
      });
    });
  });
}

// --- Processing ---

/** Full pipeline for one image; must be called through the queue. */
async function processOne(data: Buffer, color: BgColor): Promise<Buffer> {
  // 1) Downscale to max 1600px on the longer edge (respect EXIF rotation).
  const resized = await sharp(data)
    .rotate()
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();

  // 2) Local-model background removal in a separate process (see file header):
  //    the imgly package's own sharp/libvips build must never load in this process.
  const imglyEntry = resolveImglyEntry();
  const workDir = await mkdtemp(path.join(tmpdir(), "verna-bgr-"));
  const inputPath = path.join(workDir, "input.png");
  const outputPath = path.join(workDir, "cutout.png");
  const scriptPath = path.join(workDir, "bg-remove-child.cjs");
  try {
    await writeFile(inputPath, resized);
    await writeFile(scriptPath, childScriptSource(), "utf8");
    await runInferenceChild(imglyEntry, scriptPath, inputPath, outputPath);
    if (!(await fileExists(outputPath))) {
      throw new Error("حذف پس‌زمینه ناموفق بود: فایل خروجی تولید نشد.");
    }
    const cutout = await readFile(outputPath);

    // 3) Centre on a square canvas of the chosen color with 5% padding —
    //    composited HERE with the project's own sharp.
    const meta = await sharp(cutout).metadata();
    const w = meta.width ?? MAX_DIMENSION;
    const h = meta.height ?? MAX_DIMENSION;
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
  } finally {
    // Temp files and the bootstrap script are always cleaned up.
    await rm(workDir, { recursive: true, force: true });
  }
}

/**
 * Queue one image for background removal. Resolves with the final WebP buffer.
 */
export function removeProductImageBackground(data: Buffer, color: BgColor): Promise<Buffer> {
  return enqueue(() => processOne(data, color));
}
