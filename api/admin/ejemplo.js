// POST /api/admin/ejemplo: borra los pedidos y movimientos de caja de la maqueta (los marcados demo), sin tocar lo real.
import { listar, leerJSON, escribirJSON, borrar, RUTA_MOVIMIENTOS, sesionValida, sinSesion, json } from "../_lib.js";

export async function POST(request) {
  if (!sesionValida(request)) return sinSesion();
  const rutas = await listar("pedidos/");
  const aBorrar = [];
  for (let i = 0; i < rutas.length; i += 25) {
    const tanda = await Promise.all(rutas.slice(i, i + 25).map((r) => leerJSON(r).then((x) => [r, x]).catch(() => [r, null])));
    tanda.forEach(([r, x]) => x && x.datos.demo && aBorrar.push(r));
  }
  await borrar(aBorrar);
  const mov = await leerJSON(RUTA_MOVIMIENTOS);
  let movimientos = 0;
  if (mov) {
    const quedan = mov.datos.movimientos.filter((m) => !m.demo);
    movimientos = mov.datos.movimientos.length - quedan.length;
    await escribirJSON(RUTA_MOVIMIENTOS, { movimientos: quedan });
  }
  return json({ pedidos: aBorrar.length, movimientos });
}
