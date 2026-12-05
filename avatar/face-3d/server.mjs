import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const local = dirname(fileURLToPath(import.meta.url));
const files = new Map([
  ["/", "index.html"], ["/styles.css", "styles.css"], ["/viewer.mjs", "viewer.mjs"],
  ["/three/three.module.js", "node_modules/three/build/three.module.js"],
  ["/three/three.core.js", "node_modules/three/build/three.core.js"],
  ...["head.json", "vertices.bin", "triangles.bin", "body.png", "mask.png", "side-fill.jpg"].map(name => [`/model/${name}`, `model/${name}`]),
  ...["neutral", "head-right-15", "head-left-15"].map(name => [`/photos/${name}.png`, `../originals/references/${name}.png`]),
]);

const mime = {
  html: "text/html; charset=utf-8", css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8",
  png: "image/png", jpg: "image/jpeg", json: "application/json", bin: "application/octet-stream",
};

export function createViewerServer() {
  return createServer((request, response) => {
    const file = files.get(request.url?.split("?")[0]);
    if (!file || !["GET", "HEAD"].includes(request.method)) {
      response.writeHead(404).end();
      return;
    }
    const path = join(local, file);
    try {
      const length = statSync(path).size;
      response.writeHead(200, {
        "Content-Type": mime[file.split(".").at(-1)], "Content-Length": length,
        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      });
      if (request.method === "HEAD") response.end();
      else createReadStream(path).on("error", () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.FACE3D_PORT || 4184);
  createViewerServer().listen(port, "127.0.0.1", () => console.log(`Retrato 3D · http://127.0.0.1:${port}`));
}
