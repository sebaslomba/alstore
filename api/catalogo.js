// GET /api/catalogo: catálogo público para la web (solo productos visibles, sin cantidades exactas de stock).
import { leerCatalogo, tallesSinStock, json, error } from "./_lib.js";

export async function GET() {
  const r = await leerCatalogo();
  if (!r) return error("Todavía no hay catálogo cargado en el panel.", 404);
  const { productos, categorias, ajustes } = r.datos;
  // Con las ofertas apagadas en el panel, cada prenda se muestra a su precio normal.
  const ofertas = !(ajustes && ajustes.ofertasActivas === false);
  const publicos = productos
    .filter((p) => p.visible !== false)
    .map((p) => {
      const sinStock = tallesSinStock(p);
      const salida = {
        id: p.id,
        nombre: p.nombre,
        categoria: p.categoria,
        precio: !ofertas && p.antes ? p.antes : p.precio,
        precioMayorista: p.precioMayorista,
        talles: p.talles,
        colores: p.colores,
        imagen: p.imagen || "",
      };
      if (p.descripcion) salida.descripcion = p.descripcion;
      if (p.nuevo) salida.nuevo = true;
      if (ofertas && p.antes) salida.antes = p.antes;
      if (p.candente) salida.candente = p.candente;
      if (sinStock.length) salida.tallesAgotados = sinStock;
      if (p.talles.length && sinStock.length === p.talles.length) salida.agotado = true;
      return salida;
    });
  return json(
    { productos: publicos, categorias, ajustes: { mayoristaMinimo: ajustes && ajustes.mayoristaMinimo, ofertasActivas: ofertas }, actualizado: r.datos.actualizado },
    200,
    // La CDN de Vercel lo guarda 15 segundos: los cambios del panel aparecen casi enseguida.
    { "cache-control": "public, max-age=0, must-revalidate", "cdn-cache-control": "s-maxage=15, stale-while-revalidate=60" }
  );
}
