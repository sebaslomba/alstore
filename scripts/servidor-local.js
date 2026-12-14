// Servidor para probar la web y el panel en la compu, sin Vercel: `npm run dev` y abrir http://localhost:3000
// Sin BLOB_READ_WRITE_TOKEN guarda los datos en .datos-local/ y la contraseña del panel es "admin".
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const RAIZ = process.cwd();
const PUERTO = Number(process.env.PORT) || 3000;
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:" + PUERTO);
  try {
    if (url.pathname.startsWith("/api/")) {
      const archivo = path.join(RAIZ, url.pathname.replace(/\/$/, "") + ".js");
      if (!archivo.startsWith(path.join(RAIZ, "api")) || path.basename(archivo).startsWith("_")) throw Object.assign(new Error(), { code: "ENOENT" });
      const modulo = await import(pathToFileURL(archivo).href);
      const handler = modulo[req.method];
      if (!handler) { res.writeHead(405).end(); return; }
      const partes = [];
      for await (const c of req) partes.push(c);
      const cuerpo = partes.length ? Buffer.concat(partes) : undefined;
      const respuesta = await handler(new Request(url, { method: req.method, headers: req.headers, body: cuerpo }));
      const cabeceras = Object.fromEntries(respuesta.headers);
      res.writeHead(respuesta.status, cabeceras);
      res.end(Buffer.from(await respuesta.arrayBuffer()));
      return;
    }
    let ruta = decodeURIComponent(url.pathname);
    if (ruta.endsWith("/")) ruta += "index.html";
    const archivo = path.join(RAIZ, ruta);
    if (!archivo.startsWith(RAIZ)) throw Object.assign(new Error(), { code: "ENOENT" });
    let datos;
    try { datos = await fs.readFile(archivo); } catch (e) {
      if (!path.extname(archivo)) { res.writeHead(301, { location: ruta + "/" }).end(); return; }
      throw e;
    }
    res.writeHead(200, { "content-type": TIPOS[path.extname(archivo)] || "application/octet-stream" });
    res.end(datos);
  } catch (e) {
    if (e.code === "ENOENT") { res.writeHead(404).end("No encontrado"); return; }
    console.error(e);
    res.writeHead(500).end("Error");
  }
}).listen(PUERTO, () => console.log("AL Store en http://localhost:" + PUERTO));
