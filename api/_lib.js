/*
 * Utilidades compartidas por las funciones de /api.
 *
 * Los datos viven en un almacén privado de Vercel Blob:
 *   datos/catalogo.json      productos, categorías y ajustes (un solo documento)
 *   pedidos/<código>.json    un archivo por pedido
 *   fotos/<nombre>.jpg       fotos subidas desde el panel
 *
 * Sin BLOB_READ_WRITE_TOKEN (desarrollo local) se guarda todo en la carpeta .datos-local/.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const LOCAL = !process.env.BLOB_READ_WRITE_TOKEN;
const DIR_LOCAL = path.join(process.cwd(), ".datos-local");
let blob = null;
async function sdk() {
  if (!blob) blob = await import("@vercel/blob");
  return blob;
}

export class Conflicto extends Error {}

function etagDe(texto) {
  return crypto.createHash("sha1").update(texto).digest("hex");
}

/* ---------- Almacenamiento ---------- */

export async function leerJSON(ruta) {
  if (LOCAL) {
    try {
      const texto = await fs.readFile(path.join(DIR_LOCAL, ruta), "utf8");
      return { datos: JSON.parse(texto), etag: etagDe(texto) };
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }
  const { get } = await sdk();
  const r = await get(ruta, { access: "private", useCache: false });
  if (!r || r.statusCode !== 200) return null;
  const texto = await new Response(r.stream).text();
  return { datos: JSON.parse(texto), etag: r.blob.etag };
}

// Con etag: solo escribe si nadie cambió el archivo desde que se leyó (si no, lanza Conflicto).
// Con etag "nuevo": solo escribe si el archivo no existe.
export async function escribirJSON(ruta, datos, etag) {
  const texto = JSON.stringify(datos);
  if (LOCAL) {
    const archivo = path.join(DIR_LOCAL, ruta);
    if (etag) {
      const actual = await leerJSON(ruta);
      if (etag === "nuevo" ? actual : !actual || actual.etag !== etag) throw new Conflicto();
    }
    await fs.mkdir(path.dirname(archivo), { recursive: true });
    await fs.writeFile(archivo, texto);
    return etagDe(texto);
  }
  const { put } = await sdk();
  const opciones = { access: "private", contentType: "application/json", addRandomSuffix: false, cacheControlMaxAge: 60 };
  if (etag === "nuevo") opciones.allowOverwrite = false;
  else if (etag) opciones.ifMatch = etag;
  else opciones.allowOverwrite = true;
  try {
    const r = await put(ruta, texto, opciones);
    return r.etag;
  } catch (e) {
    if (etag && /precondition|already exists|412|409/i.test(String(e && (e.message || e.name)))) throw new Conflicto();
    throw e;
  }
}

export async function listar(prefijo) {
  if (LOCAL) {
    try {
      const nombres = await fs.readdir(path.join(DIR_LOCAL, prefijo));
      return nombres.map((n) => prefijo + n);
    } catch (e) {
      return [];
    }
  }
  const { list } = await sdk();
  const rutas = [];
  let cursor;
  do {
    const r = await list({ prefix: prefijo, limit: 1000, cursor });
    r.blobs.forEach((b) => rutas.push(b.pathname));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return rutas;
}

export async function borrar(rutas) {
  if (!rutas.length) return;
  if (LOCAL) {
    await Promise.all(rutas.map((r) => fs.rm(path.join(DIR_LOCAL, r), { force: true })));
    return;
  }
  const { del } = await sdk();
  for (let i = 0; i < rutas.length; i += 100) await del(rutas.slice(i, i + 100));
}

export async function subirArchivo(ruta, cuerpo, tipo) {
  if (LOCAL) {
    const archivo = path.join(DIR_LOCAL, ruta);
    await fs.mkdir(path.dirname(archivo), { recursive: true });
    await fs.writeFile(archivo, Buffer.from(cuerpo));
    return;
  }
  const { put } = await sdk();
  await put(ruta, Buffer.from(cuerpo), { access: "private", contentType: tipo, addRandomSuffix: false });
}

export async function leerArchivo(ruta) {
  if (LOCAL) {
    try {
      const cuerpo = await fs.readFile(path.join(DIR_LOCAL, ruta));
      return { cuerpo, tipo: ruta.endsWith(".webp") ? "image/webp" : "image/jpeg" };
    } catch (e) {
      return null;
    }
  }
  const { get } = await sdk();
  const r = await get(ruta, { access: "private" });
  if (!r || r.statusCode !== 200) return null;
  return { cuerpo: r.stream, tipo: r.blob.contentType };
}

/* ---------- Catálogo ---------- */

export const RUTA_CATALOGO = "datos/catalogo.json";

export const RUTA_MOVIMIENTOS = "finanzas/movimientos.json";

// La primera vez que se pide el catálogo y no hay nada, se carga la maqueta (productos, pedidos y caja de ejemplo).
export async function leerCatalogo() {
  const r = await leerJSON(RUTA_CATALOGO);
  if (r || process.env.SIN_EJEMPLO) return r;
  await sembrarEjemplo();
  return leerJSON(RUTA_CATALOGO);
}

async function sembrarEjemplo() {
  const { catalogoEjemplo, pedidosEjemplo, movimientosEjemplo } = await import("./_semilla.js");
  const catalogo = catalogoEjemplo();
  catalogo.actualizado = new Date().toISOString();
  try {
    await escribirJSON(RUTA_CATALOGO, catalogo, "nuevo");
  } catch (e) {
    if (e instanceof Conflicto) return; // otro pedido lo sembró al mismo tiempo
    throw e;
  }
  const pedidos = pedidosEjemplo(catalogo);
  for (let i = 0; i < pedidos.length; i += 20) {
    await Promise.all(pedidos.slice(i, i + 20).map((p) => escribirJSON("pedidos/" + p.codigo + ".json", p, "nuevo").catch(() => null)));
  }
  await escribirJSON(RUTA_MOVIMIENTOS, { movimientos: movimientosEjemplo() }, "nuevo").catch(() => null);
}

// Lee el catálogo, aplica un cambio y lo guarda; si otro guardado se cruzó, reintenta.
export async function cambiarCatalogo(cambio) {
  for (let intento = 0; intento < 5; intento++) {
    const actual = await leerCatalogo();
    if (!actual) return null;
    cambio(actual.datos);
    actual.datos.actualizado = new Date().toISOString();
    try {
      await escribirJSON(RUTA_CATALOGO, actual.datos, actual.etag);
      return actual.datos;
    } catch (e) {
      if (!(e instanceof Conflicto)) throw e;
    }
  }
  throw new Error("No se pudo guardar el catálogo, probá de nuevo.");
}

// Un producto está agotado si controla stock y no le queda ninguna unidad en ningún talle.
export function tallesSinStock(p) {
  if (!p.stock) return [];
  return p.talles.filter((t) => !(p.stock[t] > 0));
}

/* ---------- Sesión del panel ---------- */

const COOKIE = "als_sesion";
const DURACION = 1000 * 60 * 60 * 24 * 14; // 14 días

function secreto() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "solo-desarrollo";
}
function firmar(valor) {
  return crypto.createHmac("sha256", secreto()).update(valor).digest("base64url");
}

export function claveCorrecta(intento) {
  const real = process.env.ADMIN_PASSWORD || (LOCAL ? "admin" : "");
  if (!real || typeof intento !== "string") return false;
  const a = crypto.createHash("sha256").update(intento).digest();
  const b = crypto.createHash("sha256").update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

export function cookieSesion() {
  const vence = String(Date.now() + DURACION);
  const seguro = LOCAL ? "" : "; Secure";
  return `${COOKIE}=${vence}.${firmar(vence)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${DURACION / 1000}${seguro}`;
}
export function cookieCerrar() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

export function sesionValida(request) {
  const cookies = request.headers.get("cookie") || "";
  const m = cookies.match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)"));
  if (!m) return false;
  const [vence, firma] = m[1].split(".");
  if (!vence || !firma || Number(vence) < Date.now()) return false;
  const esperada = firmar(vence);
  return firma.length === esperada.length && crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada));
}

/* ---------- Respuestas ---------- */

export function json(datos, estado = 200, extra = {}) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}
export function error(mensaje, estado = 400) {
  return json({ error: mensaje }, estado);
}
export function sinSesion() {
  return error("Tu sesión venció. Volvé a entrar.", 401);
}

export async function leerCuerpo(request, maximo = 200_000) {
  const texto = await request.text();
  if (texto.length > maximo) throw new Error("Datos demasiado grandes.");
  try {
    return JSON.parse(texto || "{}");
  } catch (e) {
    throw new Error("Datos inválidos.");
  }
}
