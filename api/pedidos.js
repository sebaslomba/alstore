// POST /api/pedidos: la web registra el pedido justo antes de abrir WhatsApp.
// Los precios se recalculan acá con el catálogo, así nadie puede mandar un precio inventado.
import { leerCatalogo, escribirJSON, Conflicto, json, error, leerCuerpo } from "./_lib.js";

export const CODIGO_PEDIDO = /^AL-\d{6}-[A-Z0-9]{4}$/;

function texto(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}

export async function POST(request) {
  let cuerpo;
  try {
    cuerpo = await leerCuerpo(request, 20_000);
  } catch (e) {
    return error(e.message);
  }
  if (cuerpo.web) return json({ ok: true }); // campo trampa para robots
  const codigo = texto(cuerpo.codigo, 20);
  if (!CODIGO_PEDIDO.test(codigo)) return error("Código de pedido inválido.");
  const items = Array.isArray(cuerpo.items) ? cuerpo.items.slice(0, 60) : [];
  if (!items.length) return error("El pedido está vacío.");

  const r = await leerCatalogo();
  if (!r) return error("La tienda todavía no cargó su catálogo.", 503);
  const { productos, ajustes } = r.datos;

  const lineas = [];
  for (const i of items) {
    const p = productos.find((x) => x.id === i.id);
    const cant = Math.round(Number(i.cant));
    if (!p || !(cant >= 1 && cant <= 999)) return error("Hay una prenda que ya no está en el catálogo. Recargá la página.");
    const talle = texto(i.talle, 12);
    const color = texto(i.color, 40);
    if (!p.talles.includes(talle) || !p.colores.includes(color)) return error("Revisá el talle y color de " + p.nombre + ".");
    lineas.push({ id: p.id, nombre: p.nombre, talle, color, cant, precioMenor: ajustes && ajustes.ofertasActivas === false && p.antes ? p.antes : p.precio, precioMayor: p.precioMayorista, costo: p.costo || 0 });
  }
  const unidades = lineas.reduce((s, l) => s + l.cant, 0);
  const modo = cuerpo.modo === "mayorista" ? "mayorista" : "minorista";
  const porMayor = modo === "mayorista" && unidades >= ((ajustes && ajustes.mayoristaMinimo) || 6);
  lineas.forEach((l) => {
    l.precio = porMayor ? l.precioMayor : l.precioMenor;
    delete l.precioMenor;
    delete l.precioMayor;
  });

  const c = cuerpo.cliente || {};
  const envio = c.entrega === "envio";
  const ahora = new Date().toISOString();
  const pedido = {
    codigo,
    fecha: ahora,
    modo,
    porMayor,
    cliente: {
      nombre: texto(c.nombre, 80) || "Sin nombre",
      entrega: envio ? "envio" : "retiro",
      sucursal: envio ? "" : texto(c.sucursal, 80),
      direccion: envio ? texto(c.direccion, 200) : "",
    },
    items: lineas,
    unidades,
    total: lineas.reduce((s, l) => s + l.precio * l.cant, 0),
    estado: "nuevo",
    stockDescontado: false,
    nota: "",
    historial: [{ estado: "nuevo", fecha: ahora }],
  };
  try {
    await escribirJSON("pedidos/" + codigo + ".json", pedido, "nuevo");
  } catch (e) {
    if (e instanceof Conflicto) return json({ ok: true, repetido: true });
    throw e;
  }
  return json({ ok: true, codigo });
}
