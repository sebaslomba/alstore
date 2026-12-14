// GET /api/admin/catalogo: catálogo completo (con stock) para el panel.
// PUT /api/admin/catalogo: guarda el catálogo entero. Manda la versión leída ("etag") para no pisar cambios de otro.
import { leerCatalogo, escribirJSON, RUTA_CATALOGO, Conflicto, sesionValida, sinSesion, json, error, leerCuerpo } from "../_lib.js";

export async function GET(request) {
  if (!sesionValida(request)) return sinSesion();
  const r = await leerCatalogo();
  if (!r) return json({ catalogo: null, etag: null });
  return json({ catalogo: r.datos, etag: r.etag });
}

const CODIGO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;

function texto(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}
function entero(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

// Revisa y limpia lo que manda el panel; devuelve un mensaje si algo no cierra.
export function validar(c) {
  if (!c || !Array.isArray(c.productos) || typeof c.categorias !== "object") return { problema: "Formato de catálogo inválido." };
  const categorias = {};
  for (const [k, v] of Object.entries(c.categorias)) {
    const clave = texto(k, 40).toLowerCase();
    if (!/^[a-z0-9-]+$/.test(clave)) return { problema: "Categoría con clave inválida: " + k };
    categorias[clave] = texto(v, 60) || clave;
  }
  const vistos = new Set();
  const productos = [];
  for (const p of c.productos) {
    const id = texto(p.id, 40);
    if (!CODIGO.test(id)) return { problema: "Código inválido: \"" + id + "\". Usá letras, números o guiones." };
    if (vistos.has(id.toUpperCase())) return { problema: "El código " + id + " está repetido." };
    vistos.add(id.toUpperCase());
    const nombre = texto(p.nombre, 120);
    if (!nombre) return { problema: "Falta el nombre del producto " + id + "." };
    if (!categorias[p.categoria]) return { problema: "El producto " + id + " tiene una categoría que no existe." };
    const talles = [...new Set((p.talles || []).map((t) => texto(t, 12)).filter(Boolean))].slice(0, 30);
    const colores = [...new Set((p.colores || []).map((t) => texto(t, 40)).filter(Boolean))].slice(0, 30);
    if (!talles.length) return { problema: "Poné al menos un talle en " + nombre + "." };
    if (!colores.length) return { problema: "Poné al menos un color en " + nombre + "." };
    let stock = null;
    if (p.stock && typeof p.stock === "object") {
      stock = {};
      talles.forEach((t) => (stock[t] = entero(p.stock[t])));
    }
    const imagen = texto(p.imagen, 300);
    if (imagen && !/^(\/api\/foto\?p=fotos\/[a-z0-9-]+\.(jpg|webp)|img\/[\w./-]+|https:\/\/[\w./?=&%-]+)$/.test(imagen)) {
      return { problema: "La foto de " + nombre + " tiene una dirección inválida." };
    }
    const limpio = {
      id,
      nombre,
      categoria: p.categoria,
      precio: entero(p.precio),
      precioMayorista: entero(p.precioMayorista),
      costo: entero(p.costo), // lo que le cuesta a la tienda; nunca sale en la web
      talles,
      colores,
      stock,
      imagen,
      descripcion: texto(p.descripcion, 600),
      nuevo: !!p.nuevo,
      visible: p.visible !== false,
    };
    // Opcionales: precio anterior (sale en Ofertas) y puesto en "Lo más candente" (1 = el más pedido).
    const antes = entero(p.antes);
    if (antes) limpio.antes = antes;
    const candente = entero(p.candente);
    if (candente) limpio.candente = Math.min(candente, 99);
    if (!limpio.precio) return { problema: "Falta el precio por menor de " + nombre + "." };
    if (!limpio.precioMayorista) limpio.precioMayorista = limpio.precio;
    if (limpio.antes && limpio.antes <= limpio.precio) return { problema: "En " + nombre + ", el precio anterior tiene que ser mayor al actual." };
    productos.push(limpio);
  }
  const minimo = entero(c.ajustes && c.ajustes.mayoristaMinimo) || 6;
  return { catalogo: { productos, categorias, ajustes: { mayoristaMinimo: Math.min(minimo, 999), ofertasActivas: !(c.ajustes && c.ajustes.ofertasActivas === false) } } };
}

export async function PUT(request) {
  if (!sesionValida(request)) return sinSesion();
  let cuerpo;
  try {
    cuerpo = await leerCuerpo(request, 2_000_000);
  } catch (e) {
    return error(e.message);
  }
  const { problema, catalogo } = validar(cuerpo.catalogo);
  if (problema) return error(problema);
  catalogo.actualizado = new Date().toISOString();
  try {
    const etag = await escribirJSON(RUTA_CATALOGO, catalogo, cuerpo.etag || "nuevo");
    return json({ catalogo, etag });
  } catch (e) {
    if (e instanceof Conflicto) {
      return error("Alguien más guardó cambios recién. Recargamos el catálogo: revisá y volvé a guardar.", 409);
    }
    throw e;
  }
}
