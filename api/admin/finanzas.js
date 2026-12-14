// Caja de la tienda: gastos y ventas que no pasan por la web (ventas en el local, por ejemplo).
// GET lista los movimientos; POST agrega uno; DELETE ?id= borra uno.
// Las ventas de la web se calculan en el panel a partir de los pedidos.
import crypto from "node:crypto";
import { leerJSON, escribirJSON, Conflicto, RUTA_MOVIMIENTOS, sesionValida, sinSesion, json, error, leerCuerpo } from "../_lib.js";

export const CATEGORIAS = {
  ingreso: ["Venta en local", "Otros ingresos"],
  gasto: ["Mercadería", "Alquiler", "Sueldos", "Servicios", "Publicidad", "Envíos", "Impuestos", "Otros"],
};
export const MEDIOS = ["Efectivo", "Transferencia", "Tarjeta", "QR"];

async function cambiar(cambio) {
  for (let intento = 0; intento < 5; intento++) {
    const r = await leerJSON(RUTA_MOVIMIENTOS);
    const datos = r ? r.datos : { movimientos: [] };
    cambio(datos);
    try {
      await escribirJSON(RUTA_MOVIMIENTOS, datos, r ? r.etag : "nuevo");
      return datos;
    } catch (e) {
      if (!(e instanceof Conflicto)) throw e;
    }
  }
  throw new Error("No se pudo guardar, probá de nuevo.");
}

export async function GET(request) {
  if (!sesionValida(request)) return sinSesion();
  const r = await leerJSON(RUTA_MOVIMIENTOS);
  return json({ movimientos: r ? r.datos.movimientos : [], categorias: CATEGORIAS, medios: MEDIOS });
}

export async function POST(request) {
  if (!sesionValida(request)) return sinSesion();
  let c;
  try {
    c = await leerCuerpo(request, 5000);
  } catch (e) {
    return error(e.message);
  }
  const tipo = c.tipo === "ingreso" ? "ingreso" : "gasto";
  const monto = Math.round(Number(c.monto));
  if (!(monto > 0 && monto < 1e12)) return error("Poné un monto válido.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fecha || "")) return error("Fecha inválida.");
  const concepto = String(c.concepto || "").trim().slice(0, 120);
  if (!concepto) return error("Escribí un concepto.");
  const mov = {
    id: Date.now().toString(36) + crypto.randomBytes(3).toString("hex"),
    fecha: c.fecha,
    tipo,
    categoria: CATEGORIAS[tipo].includes(c.categoria) ? c.categoria : CATEGORIAS[tipo][CATEGORIAS[tipo].length - 1],
    concepto,
    monto,
    medio: MEDIOS.includes(c.medio) ? c.medio : "Efectivo",
    sucursal: String(c.sucursal || "").slice(0, 80),
  };
  const datos = await cambiar((d) => d.movimientos.unshift(mov));
  return json({ movimiento: mov, movimientos: datos.movimientos });
}

export async function DELETE(request) {
  if (!sesionValida(request)) return sinSesion();
  const id = new URL(request.url).searchParams.get("id");
  const datos = await cambiar((d) => (d.movimientos = d.movimientos.filter((m) => m.id !== id)));
  return json({ movimientos: datos.movimientos });
}
