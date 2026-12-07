/**
 * Prints the closure of runtime node_modules packages needed by
 * @imgly/background-removal-node (one "node_modules/<path>" per line),
 * computed by following package.json "dependencies" with node's resolution
 * rules, including nested node_modules inside each package. Used by
 * deploy/deploy.sh to copy the bg-removal child's runtime deps into the
 * standalone release (Next's file tracing misses them because the package
 * is only referenced via a runtime absolute path).
 */
const fs = require("fs");
const path = require("path");

const repo = process.argv[2];
if (!repo) {
  console.error("usage: imgly-deps.cjs <repo-root>");
  process.exit(1);
}
const NM = path.join(repo, "node_modules");
const imgly = path.join(NM, "@imgly", "background-removal-node");

const out = new Set();
const missing = new Set();

/** Resolve dependency d starting from pkgDir, following node resolution. */
function resolveDep(pkgDir, d) {
  let dir = path.dirname(pkgDir);
  for (;;) {
    const candidate = path.join(dir, "node_modules", d);
    if (fs.existsSync(path.join(candidate, "package.json"))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function addPkg(pkgDir) {
  const rel = path.relative(path.join(repo, "node_modules"), pkgDir).replace(/\\/g, "/");
  if (out.has(rel) || rel.startsWith("..")) return;
  out.add(rel);
  // packages nested inside this package's own node_modules
  const nested = path.join(pkgDir, "node_modules");
  if (fs.existsSync(nested)) {
    for (const entry of fs.readdirSync(nested)) {
      const child = path.join(nested, entry);
      if (fs.existsSync(path.join(child, "package.json"))) {
        addPkg(child);
      } else if (entry.startsWith("@")) {
        for (const sub of fs.readdirSync(child)) {
          const child2 = path.join(child, sub);
          if (fs.existsSync(path.join(child2, "package.json"))) addPkg(child2);
        }
      }
    }
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
  for (const d of Object.keys(pkg.dependencies ?? {})) {
    const found = resolveDep(pkgDir, d);
    if (!found) {
      missing.add(d);
      continue;
    }
    addPkg(found);
  }
}

if (!fs.existsSync(path.join(imgly, "package.json"))) {
  console.error("@imgly/background-removal-node not found — run npm ci first");
  process.exit(1);
}
addPkg(imgly);
for (const m of missing) console.error(`MISSING: ${m}`);
console.log(
  [...out]
    .sort()
    .map((r) => `node_modules/${r}`)
    .join("\n")
);
