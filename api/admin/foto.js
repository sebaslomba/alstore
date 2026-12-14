// POST /api/admin/foto: sube una foto (el panel ya la achica a JPG antes de mandarla).
import crypto from "node:crypto";
import { sesionValida, sinSesion, subirArchivo, json, error } from "../_lib.js";

const MAXIMO = 4 * 1024 * 1024;

export async function POST(request) {
  if (!sesionValida(request)) return sinSesion();
  const tipo = request.headers.get("content-type") || "";
  if (!/^image\/(jpeg|webp)$/.test(tipo)) return error("La foto tiene que ser JPG o WEBP.");
  const cuerpo = await request.arrayBuffer();
  if (!cuerpo.byteLength) return error("La foto llegó vacía.");
  if (cuerpo.byteLength > MAXIMO) return error("La foto es muy pesada (máximo 4 MB).");
  const ruta = "fotos/" + Date.now().toString(36) + "-" + crypto.randomBytes(4).toString("hex") + (tipo === "image/webp" ? ".webp" : ".jpg");
  await subirArchivo(ruta, cuerpo, tipo);
  return json({ imagen: "/api/foto?p=" + ruta });
}
