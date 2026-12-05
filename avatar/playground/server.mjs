import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const directory = dirname(fileURLToPath(import.meta.url));
const mime = new Map([
  ["html", "text/html; charset=utf-8"], ["css", "text/css; charset=utf-8"],
  ["js", "text/javascript; charset=utf-8"], ["mjs", "text/javascript; charset=utf-8"],
  ["wasm", "application/wasm"], ["riv", "application/octet-stream"],
]);
const files = {
  "/": "index.html",
  "/styles.css": "styles.css",
  "/controller.mjs": "controller.mjs",
  "/runtime/rive.js": "node_modules/@rive-app/webgl2/rive.js",
  "/runtime/rive.wasm": "node_modules/@rive-app/webgl2/rive.wasm",
  "/runtime/rive_fallback.wasm": "node_modules/@rive-app/webgl2/rive_fallback.wasm",
  "/avatar.riv": "../rive/exports/avatar.riv",
};

export function createPlaygroundServer() {
  return createServer((request, response) => {
    const pathname = request.url?.split("?")[0];
    const name = Object.hasOwn(files, pathname) ? files[pathname] : undefined;
    if (!name || !["GET", "HEAD"].includes(request.method)) {
      response.writeHead(404).end();
      return;
    }
    const file = join(directory, name);
    try {
      const size = statSync(file).size;
      response.writeHead(200, {
        "Content-Type": mime.get(name.split(".").at(-1)),
        "Content-Length": size,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      if (request.method === "HEAD") response.end();
      else createReadStream(file).on("error", () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.AVATAR_PLAYGROUND_PORT || 4178);
  createPlaygroundServer().listen(port, "127.0.0.1", () => {
    console.log(`Portfolio Avatar · http://127.0.0.1:${port}`);
  });
}
