/*
 * Datos de ejemplo para la maqueta: catálogo con stock, pedidos de los últimos meses y movimientos de caja.
 * Todo lo generado lleva demo: true, así se puede borrar desde Ajustes sin tocar lo real.
 */
import { CATALOGO_EJEMPLO } from "./_catalogo-ejemplo.js";

// Azar con semilla fija: la maqueta sale igual cada vez.
function azar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const elegir = (r, lista) => lista[Math.floor(r() * lista.length)];
const dia = (d) => d.toISOString().slice(0, 10);

export function catalogoEjemplo() {
  return JSON.parse(JSON.stringify(CATALOGO_EJEMPLO));
}

const NOMBRES = ["Diego Benítez", "Marcos Giménez", "Luis Acosta", "Javier Ortiz", "Rodrigo Cabrera", "Fernando Duarte",
  "Matías Ramírez", "Carlos Vera", "Sebastián Rojas", "Nicolás Báez", "Hugo Martínez", "Gustavo Insfrán", "Óscar Villalba",
  "Alejandro Núñez", "Pablo Galeano", "Tienda Don Blas (Caaguazú)", "Boutique Kuarahy (CDE)", "Moda Sur (Encarnación)",
  "Distribuidora Ñandutí", "Outlet Central (San Lorenzo)"];
const CIUDADES = ["Encarnación, barrio San Pedro", "Ciudad del Este, Área 1", "Coronel Oviedo, centro", "Caaguazú, barrio Santa Rosa",
  "Concepción, centro", "Villarrica, barrio Ybaroty", "Pedro Juan Caballero, centro", "Pilar, barrio Loma Clavel", "San Lorenzo, Reducto"];
const SUCURSALES = ["Villa Elisa", "Fernando de la Mora, Zona Sur", "Luque"];

export function pedidosEjemplo(catalogo, ahora = new Date()) {
  const r = azar(2026);
  const productos = catalogo.productos.filter((p) => p.visible !== false);
  const minimo = (catalogo.ajustes && catalogo.ajustes.mayoristaMinimo) || 6;
  const pedidos = [];
  const usados = new Set();
  for (let atras = 75; atras >= 0; atras--) {
    const cuantos = atras === 0 ? 2 : Math.floor(r() * 3);
    for (let n = 0; n < cuantos; n++) {
      const fecha = new Date(ahora.getTime() - atras * 864e5);
      fecha.setUTCHours(12 + Math.floor(r() * 10), Math.floor(r() * 60), 0, 0);
      if (fecha > ahora) fecha.setTime(ahora.getTime() - (n + 1) * 47 * 60000);
      const mayorista = r() < 0.25;
      const lineas = [];
      const cantLineas = mayorista ? 2 + Math.floor(r() * 3) : 1 + Math.floor(r() * 2);
      for (let i = 0; i < cantLineas; i++) {
        const p = elegir(r, productos);
        const cant = mayorista ? 2 + Math.floor(r() * 5) : r() < 0.8 ? 1 : 2;
        lineas.push({ id: p.id, nombre: p.nombre, talle: elegir(r, p.talles), color: elegir(r, p.colores), cant, p });
      }
      const unidades = lineas.reduce((s, l) => s + l.cant, 0);
      const porMayor = mayorista && unidades >= minimo;
      const items = lineas.map(({ p, ...l }) => ({ ...l, precio: porMayor ? p.precioMayorista : p.precio, costo: p.costo || 0 }));
      let estado;
      const x = r();
      if (atras === 0) estado = n === 0 ? "nuevo" : "confirmado";
      else if (atras <= 2) estado = x < 0.4 ? "nuevo" : x < 0.7 ? "confirmado" : "pagado";
      else if (atras <= 6) estado = x < 0.3 ? "pagado" : x < 0.75 ? "enviado" : x < 0.9 ? "entregado" : "cancelado";
      else estado = x < 0.9 ? "entregado" : "cancelado";
      const envio = mayorista || r() < 0.4;
      const f = dia(fecha).slice(2).replace(/-/g, "");
      let codigo;
      do {
        codigo = "AL-" + f + "-" + Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(r() * 32)]).join("");
      } while (usados.has(codigo));
      usados.add(codigo);
      const historial = [{ estado: "nuevo", fecha: fecha.toISOString() }];
      const pasos = { confirmado: ["confirmado"], pagado: ["confirmado", "pagado"], enviado: ["confirmado", "pagado", "enviado"],
        entregado: ["confirmado", "pagado", "enviado", "entregado"], cancelado: ["cancelado"] }[estado] || [];
      pasos.forEach((e, i) => historial.push({ estado: e, fecha: new Date(fecha.getTime() + (i + 1) * 5 * 3600e3).toISOString() }));
      pedidos.push({
        codigo, fecha: fecha.toISOString(), modo: mayorista ? "mayorista" : "minorista", porMayor,
        cliente: {
          nombre: mayorista ? elegir(r, NOMBRES.slice(15)) : elegir(r, NOMBRES.slice(0, 15)),
          entrega: envio ? "envio" : "retiro",
          sucursal: envio ? "" : elegir(r, SUCURSALES),
          direccion: envio ? elegir(r, CIUDADES) : "",
        },
        items, unidades, total: items.reduce((s, l) => s + l.precio * l.cant, 0),
        estado, stockDescontado: estado !== "nuevo" && estado !== "cancelado",
        nota: estado === "pagado" && r() < 0.5 ? "Pagó por transferencia" : "",
        historial, demo: true,
      });
    }
  }
  return pedidos;
}

export function movimientosEjemplo(ahora = new Date()) {
  const r = azar(1977);
  const lista = [];
  let n = 0;
  const agregar = (fecha, tipo, categoria, concepto, monto, medio, sucursal = "") => {
    if (fecha > ahora) return;
    lista.push({ id: "demo-" + (++n), fecha: dia(fecha), tipo, categoria, concepto, monto: Math.round(monto / 1000) * 1000, medio, sucursal, demo: true });
  };
  for (let m = 2; m >= 0; m--) {
    const base = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() - m, 1, 12));
    const en = (d) => new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), d, 12));
    const variar = (v) => v * (0.9 + r() * 0.2);
    agregar(en(1), "gasto", "Sueldos", "Sueldos del mes", variar(16200000), "Transferencia");
    agregar(en(5), "gasto", "Alquiler", "Alquiler local Villa Elisa", 3500000, "Transferencia", "Villa Elisa");
    agregar(en(5), "gasto", "Alquiler", "Alquiler local Zona Sur", 3000000, "Transferencia", "Fernando de la Mora, Zona Sur");
    agregar(en(5), "gasto", "Alquiler", "Alquiler local Luque", 2800000, "Transferencia", "Luque");
    agregar(en(3), "gasto", "Publicidad", "Publicidad en Instagram", variar(900000), "Tarjeta");
    agregar(en(10), "gasto", "Servicios", "ANDE, agua e internet", variar(1350000), "Transferencia");
    agregar(en(8), "gasto", "Mercadería", "Compra de mercadería a proveedor", variar(14000000), "Transferencia");
    agregar(en(22), "gasto", "Mercadería", "Reposición de remeras y bermudas", variar(9500000), "Transferencia");
    agregar(en(25), "gasto", "Impuestos", "IVA del mes", variar(1800000), "Transferencia");
    agregar(en(18), "gasto", "Otros", "Bolsas y etiquetas", variar(450000), "Efectivo");
    // Cierre de caja de cada local dos veces por semana (lunes y jueves) y encomiendas cada semana.
    for (let d = 1; d <= 31; d++) {
      const f = en(d);
      if (f.getUTCMonth() !== base.getUTCMonth()) break;
      const diaSemana = f.getUTCDay();
      if (diaSemana === 1) agregar(f, "gasto", "Envíos", "Encomiendas de la semana", variar(420000), "Efectivo");
      if (diaSemana !== 1 && diaSemana !== 4) continue;
      SUCURSALES.forEach((s, i) => {
        const medio = ["Efectivo", "Tarjeta", "QR"][(i + d) % 3];
        agregar(f, "ingreso", "Venta en local", "Cierre de caja " + s.split(",")[0], variar([6200000, 4900000, 4300000][i]), medio, s);
      });
    }
  }
  return lista.sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
}
