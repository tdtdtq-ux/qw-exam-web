import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "./build.mjs";

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".woff2": "font/woff2", ".avif": "image/avif", ".gif": "image/gif",
};

// Only the public support form is forwarded. Never pass cookies, tokens in
// headers, or arbitrary destinations to the live API.
export function previewServer(files, send = fetch) {
  return createServer(async (req, res) => {
    const end = (status, content = "", type = "text/plain") => {
      res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
      res.end(content);
    };
    const host = req.headers.host;
    const port = req.socket.localPort;
    if (host !== "127.0.0.1:" + port && host !== "localhost:" + port) return end(403);
    const path = req.url.split("?")[0];
    if (req.method === "POST" && path === "/v1/public/contact") {
      if (req.headers.origin !== "http://" + host) return end(403);
      if (req.headers["content-type"] !== "application/json") return end(415);
      try {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 32768) return end(413);
          chunks.push(chunk);
        }
        const response = await send("https://api.qwapps.fyi/v1/public/contact", {
          method: "POST", headers: { "content-type": "application/json" },
          body: Buffer.concat(chunks), redirect: "error", signal: AbortSignal.timeout(20000),
        });
        return end(response.status, JSON.stringify(await response.json()), "application/json");
      } catch { return end(502); }
    }
    if (req.method !== "GET" && req.method !== "HEAD") return end(405);
    const file = path.slice(1) + (path.endsWith("/") ? "index.html" : "");
    if (!files.has(file)) {
      if (files.has(file + "/index.html")) {
        res.writeHead(308, { location: path + "/" + req.url.slice(path.length) });
        return res.end();
      }
      return end(404);
    }
    try {
      return end(200, await readFile(new URL("./dist/" + file, import.meta.url)), types[extname(file)]);
    } catch { return end(404); }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  previewServer(build()).listen(4312, "127.0.0.1", () => {
    console.log("http://127.0.0.1:4312/ — support requests create LIVE tickets.");
  });
}
