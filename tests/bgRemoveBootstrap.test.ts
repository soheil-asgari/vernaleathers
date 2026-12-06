import { afterAll, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { isValidBgColor } from "@/lib/bgRemove";

/**
 * The background-removal child-process harness (bgRemove.ts) forks a small
 * CJS bootstrap that requires the imgly entry from IMGLY_ENTRY and exchanges
 * images via temp files. These tests verify the same bootstrap mechanism with
 * a STUB entry script — no ONNX model or imgly's sharp build is loaded, so
 * the suite stays fast and the main process never touches imgly's libvips.
 */

const dirs: string[] = [];

afterAll(async () => {
  await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
});

async function makeWorkDir(): Promise<string> {
  const d = await mkdtemp(path.join(tmpdir(), "verna-bgr-test-"));
  dirs.push(d);
  return d;
}

async function runBootstrap(scriptSource: string, stubEntrySource: string, inputPng: string | Buffer) {
  const workDir = await makeWorkDir();
  const scriptPath = path.join(workDir, "bg-remove-child.cjs");
  const entryPath = path.join(workDir, "imgly-stub.cjs");
  const inputPath = path.join(workDir, "input.png");
  const outputPath = path.join(workDir, "cutout.png");
  await writeFile(scriptPath, scriptSource, "utf8");
  await writeFile(entryPath, stubEntrySource, "utf8");
  await writeFile(inputPath, inputPng);
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, inputPath, outputPath], {
      stdio: ["ignore", "ignore", "pipe"],
      env: { ...process.env, IMGLY_ENTRY: entryPath },
    });
    let stderr = "";
    child.stderr?.on("data", (c: Buffer) => (stderr += c.toString()));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`exit ${code}: ${stderr}`))));
  });
  return { workDir, outputPath };
}

// Exact copy of the bootstrap from src/lib/bgRemove.ts (childScriptSource).
const BOOTSTRAP = `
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

const STUB_OK = `
module.exports = {
  removeBackground: async (blob) => {
    const buf = Buffer.from(await blob.arrayBuffer());
    // "cut-out": same bytes wrapped as PNG marker — content is irrelevant here
    return new Blob([Buffer.concat([Buffer.from("CUTOUT:"), buf])], { type: "image/png" });
  },
};
`;

const STUB_FAIL = `
module.exports = {
  removeBackground: async () => { throw new Error("model exploded"); },
};
`;

describe("bgRemove bootstrap child-process mechanism", () => {
  it("exposes the Persian-invalid color guard", () => {
    expect(isValidBgColor("white")).toBe(true);
    expect(isValidBgColor("gray")).toBe(true);
    expect(isValidBgColor("black")).toBe(true);
    expect(isValidBgColor("green")).toBe(false);
    expect(isValidBgColor(null)).toBe(false);
  });

  it("bootstrap writes the cut-out temp file from a stub entry and exits 0", async () => {
    const { outputPath } = await runBootstrap(BOOTSTRAP, STUB_OK, "fake-png");
    const out = await readFile(outputPath);
    expect(out.toString().startsWith("CUTOUT:")).toBe(true);
  });

  it("bootstrap exits 1 and logs the stack when the entry throws", async () => {
    await expect(runBootstrap(BOOTSTRAP, STUB_FAIL, "fake-png")).rejects.toThrow(
      /exit 1[\s\S]*model exploded/
    );
  });

  it("imgly entry resolves from process.cwd() (fails when @imgly is missing)", () => {
    // Mirrors resolveImglyEntry() in src/lib/bgRemove.ts: the child entry must
    // be found via an absolute path under process.cwd()/node_modules, since
    // createRequire(import.meta.url) is unusable inside webpack-bundled code.
    const candidates = [
      path.join(process.cwd(), "node_modules", "@imgly", "background-removal-node", "dist", "index.cjs"),
      path.join(process.cwd(), "node_modules", "@imgly", "background-removal-node"),
    ];
    const entry = candidates.find((c) => existsSync(c));
    expect(entry, "imgly entry not resolvable from cwd").toBeTruthy();
    expect(entry).toMatch(/background-removal-node/);
  });
});
