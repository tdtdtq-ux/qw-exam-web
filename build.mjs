import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const source = existsSync(join(root, "public", "index.html")) ? join(root, "public") : root;
const output = join(root, "dist");
const pages = [
  "_headers", "index.html", "404.html", "styles.css", "catalog.js", "home.js", "products.json",
  "contact/index.html", "contact/form.js", "privacy/index.html", "terms/index.html",
];

const questionPath = /^questions\/([a-z0-9][a-z0-9-]{0,63})\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(?:png|jpe?g|webp)$/;

export function publicFiles(site = source) {
  const files = [...pages];
  const products = JSON.parse(readFileSync(join(site, "products.json"), "utf8"));
  const apps = new Set(products.apps.map(app => app.appSlug));
  for (const folder of ["assets", "questions"]) {
    const dir = join(site, folder);
    if (!existsSync(dir)) continue;
    if (!lstatSync(dir).isDirectory()) throw new Error("Expected a local directory: " + folder);
    for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const path = relative(site, join(entry.parentPath, entry.name)).replaceAll("\\", "/");
      if (folder === "questions") {
        const match = questionPath.exec(path);
        if (match && path.length < 512 && apps.has(match[1])) files.push(path);
      } else if (/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(entry.name) &&
          !path.split("/").some(segment => segment.startsWith("."))) {
        files.push(path);
      }
    }
  }
  return files;
}

function build() {
  const files = new Set(publicFiles());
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
    if (!lstatSync(file).isFile()) throw new Error("Missing public file: " + path);
    mkdirSync(dirname(join(output, path)), { recursive: true });
    copyFileSync(file, join(output, path));
  }
  console.log(`Prepared ${files.size} public files in dist/`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build();
