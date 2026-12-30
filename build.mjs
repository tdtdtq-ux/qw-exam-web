import { createHash } from "node:crypto";
import { renderPages } from "./landing.mjs";
import { readFileSync, writeFileSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const source = existsSync(join(root, "public", "index.html")) ? join(root, "public") : root;
const output = join(root, "dist");
const pages = [
  "_headers", "index.html", "404.html", "styles.css", "catalog.js", "home.js", "practice.js", "showcase.css", "products.json",
  "refunds/index.html", "refunds/help.js", "contact/index.html", "contact/form.js", "privacy/index.html", "terms/index.html",
];

// Profile photos and exam figures live in R2. Pages ships site artwork only.
export function publicFiles(site = source) {
  const files = [...pages];
  const dir = join(site, "assets");
  if (!existsSync(dir)) return files;
  if (!lstatSync(dir).isDirectory()) throw new Error("Expected a local assets directory");
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (!/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(entry.name) &&
        !(entry.parentPath === join(dir, "fonts") && /^(dm-sans|fraunces)(-LICENSE[.]txt|[.]woff2)$/.test(entry.name))) continue;
    const path = relative(site, join(entry.parentPath, entry.name)).replaceAll("\\", "/");
    if (!path.split("/").some(segment => segment.startsWith("."))) files.push(path);
  }
  return files;
}

// Cloudflare and returning browsers can cache a previous script for hours.
// A content-based URL changes only when an asset or its imports change.
export function versionAssets(html, versions) {
  return html.replace(/((?:src|href)="\/)([^"?#]+)(")/g, (match, prefix, path, end) =>
    versions.has(path) ? prefix + path + "?v=" + versions.get(path) + end : match);
}

export function build() {
  const read = path => {
    const file = join(source, path);
    if (!lstatSync(file).isFile()) throw new Error("Expected a local file " + path);
    return readFileSync(file, "utf8");
  };
  const views = renderPages(read("index.html"), JSON.parse(read("products.json")).apps);
  const files = new Set([...publicFiles(), ...views.keys()]);
  const versions = new Map();
  const hash = content => createHash("sha256").update(content).digest("hex").slice(0, 12);
  for (const path of files) {
    if (path.startsWith("assets/")) versions.set(path, hash(readFileSync(join(source, path))));
  }
  const catalogVersion = hash(read("catalog.js"));
  for (const path of files) {
    if (path.endsWith(".css") || path.endsWith(".js")) {
      let content = read(path);
      if (path === "contact/form.js" || path === "refunds/help.js") {
        content = content.replace('"../catalog.js"', '"../catalog.js?v=' + catalogVersion + '"');
      }
      if (path.endsWith(".css")) {
        content = content.replace(/url\(["']?\/(assets\/[^)"']+)["']?\)/g, (match, asset) =>
          versions.has(asset) ? 'url("/' + asset + '?v=' + versions.get(asset) + '")' : match);
      }
      views.set(path, content);
      versions.set(path, hash(content));
    }
  }
  mkdirSync(output, { recursive: true });
  if (!lstatSync(output).isDirectory()) throw new Error("Expected a local dist directory");
  // Refuse stale files and symlinks so reusing a local build directory cannot
  // accidentally publish a removed asset or a file outside the manifest.
  for (const entry of readdirSync(output, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const path = relative(output, join(entry.parentPath, entry.name)).replaceAll("\\", "/");
    if (!entry.isFile() || !files.has(path)) throw new Error("Unexpected file in dist: " + path);
  }
  for (const path of files) {
    const file = join(source, path);
    const target = join(output, path);
    mkdirSync(dirname(target), { recursive: true });
    if (path.endsWith(".html")) {
      writeFileSync(target, versionAssets(views.get(path) ?? read(path), versions));
    } else if (views.has(path)) {
      writeFileSync(target, views.get(path));
    } else {
      if (!lstatSync(file).isFile()) throw new Error("Missing public file: " + path);
      copyFileSync(file, target);
    }
  }
  console.log(`Prepared ${files.size} public files in dist/`);
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build();
