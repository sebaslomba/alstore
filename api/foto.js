// GET /api/foto?p=fotos/xxx.jpg: sirve las fotos subidas desde el panel (quedan en la CDN por un año).
import { leerArchivo } from "./_lib.js";

export async function GET(request) {
  const p = new URL(request.url).searchParams.get("p") || "";
  if (!/^fotos\/[a-z0-9-]+\.(jpg|webp)$/.test(p)) return new Response("No encontrada", { status: 404 });
  const f = await leerArchivo(p);
  if (!f) return new Response("No encontrada", { status: 404 });
  return new Response(f.cuerpo, {
    headers: { "content-type": f.tipo || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" },
  });
}
