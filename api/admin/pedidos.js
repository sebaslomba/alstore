// GET /api/admin/pedidos: últimos pedidos, del más nuevo al más viejo.
// PATCH /api/admin/pedidos: cambia el estado o la nota de un pedido y ajusta el stock.
//   Al pasar de "nuevo" a confirmado/pagado/enviado/entregado se descuenta el stock una sola vez;
//   si después se cancela, se devuelve.
import { listar, leerJSON, escribirJSON, Conflicto, cambiarCatalogo, sesionValida, sinSesion, json, error, leerCuerpo } from "../_lib.js";
import { CODIGO_PEDIDO } from "../pedidos.js";

export const ESTADOS = ["nuevo", "confirmado", "pagado", "enviado", "entregado", "cancelado"];
const MAXIMO = 300;

export async function GET(request) {
  if (!sesionValida(request)) return sinSesion();
  // El código empieza con la fecha (AL-aammdd-XXXX), así que ordenar por nombre es ordenar por fecha.
  const rutas = (await listar("pedidos/")).sort().reverse().slice(0, MAXIMO);
  const pedidos = [];
  for (let i = 0; i < rutas.length; i += 25) {
    const tanda = await Promise.all(rutas.slice(i, i + 25).map((r) => leerJSON(r).catch(() => null)));
    tanda.forEach((t) => t && pedidos.push(t.datos));
  }
  pedidos.sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  return json({ pedidos });
}

function moverStock(catalogo, items, signo) {
  const faltantes = [];
  items.forEach((i) => {
    const p = catalogo.productos.find((x) => x.id === i.id);
    if (!p || !p.stock || !(i.talle in p.stock)) return;
    const nuevo = p.stock[i.talle] + signo * i.cant;
    if (nuevo < 0) faltantes.push(p.nombre + " talle " + i.talle);
    p.stock[i.talle] = Math.max(0, nuevo);
  });
  return faltantes;
}

export async function PATCH(request) {
  if (!sesionValida(request)) return sinSesion();
  let cuerpo;
  try {
    cuerpo = await leerCuerpo(request, 5000);
  } catch (e) {
    return error(e.message);
  }
  if (!CODIGO_PEDIDO.test(cuerpo.codigo || "")) return error("Pedido inválido.");
  if (cuerpo.estado !== undefined && !ESTADOS.includes(cuerpo.estado)) return error("Estado inválido.");
  const ruta = "pedidos/" + cuerpo.codigo + ".json";

  for (let intento = 0; intento < 4; intento++) {
    const r = await leerJSON(ruta);
    if (!r) return error("No encontramos ese pedido.", 404);
    const p = r.datos;
    const descontadoAntes = p.stockDescontado;
    let aviso = "";
    if (typeof cuerpo.nota === "string") p.nota = cuerpo.nota.trim().slice(0, 500);
    if (cuerpo.estado && cuerpo.estado !== p.estado) {
      const descontar = cuerpo.estado !== "nuevo" && cuerpo.estado !== "cancelado" && !p.stockDescontado;
      const devolver = (cuerpo.estado === "cancelado" || cuerpo.estado === "nuevo") && p.stockDescontado;
      if (descontar || devolver) {
        let faltantes = [];
        await cambiarCatalogo((c) => {
          faltantes = moverStock(c, p.items, descontar ? -1 : 1);
        });
        p.stockDescontado = descontar;
        if (faltantes.length) aviso = "Ojo: no alcanzaba el stock de " + faltantes.join(", ") + ". Quedó en 0.";
      }
      p.estado = cuerpo.estado;
      p.historial.push({ estado: cuerpo.estado, fecha: new Date().toISOString() });
    }
    try {
      await escribirJSON(ruta, p, r.etag);
      return json({ pedido: p, aviso });
    } catch (e) {
      if (!(e instanceof Conflicto)) throw e;
      // Otro cambio se cruzó. Si ya movimos stock, lo deshacemos antes de reintentar.
      if (p.stockDescontado !== descontadoAntes) {
        await cambiarCatalogo((c) => moverStock(c, p.items, p.stockDescontado ? 1 : -1));
      }
    }
  }
  return error("No se pudo guardar, probá de nuevo.", 409);
}
