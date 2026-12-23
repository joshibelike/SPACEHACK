import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import apply from "./api/apply.js";
export default createServer(async (req, res) => {
  try {
    const path = req.url.split("?")[0];
    if (path === "/api/apply") return await apply(req, res);
    const file = path === "/" ? "/index.html" : path;
    if (!/^\/[\w-]+\.(html|css|js|woff2|webp|png|svg)$/.test(file))
      throw Error();
    const body = await readFile(new URL("./public" + file, import.meta.url));
    res.setHeader(
      "Content-Type",
      {
        html: "text/html; charset=utf-8",
        css: "text/css",
        js: "text/javascript",
        woff2: "font/woff2",
        webp: "image/webp",
        png: "image/png",
        svg: "image/svg+xml",
      }[file.split(".")[1]],
    );
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(process.env.PORT || 3000);
