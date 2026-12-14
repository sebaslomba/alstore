/*
 * Catálogo de productos.
 *
 * Por ahora son productos de ejemplo. Más adelante esta lista puede salir
 * directamente del sistema de caja (POS) de la tienda, con el mismo formato.
 *
 * Campos:
 *   id               código único (idealmente el mismo código del POS)
 *   nombre           nombre que ve el cliente
 *   categoria        una de las claves de CATEGORIAS
 *   precio           precio minorista en guaraníes
 *   precioMayorista  precio por mayor en guaraníes
 *   talles           talles disponibles
 *   colores          colores disponibles
 *   imagen           ruta de la foto, por ejemplo "img/productos/remera-01.jpg"
 *                    (si falta, se muestra un dibujo de la categoría)
 *   nuevo            true para marcarlo como ingreso nuevo
 *   agotado          true si no hay stock
 */
window.CATEGORIAS = {
  remeras: "Remeras",
  camisas: "Camisas",
  pantalones: "Pantalones",
  bermudas: "Bermudas",
  abrigos: "Buzos y camperas",
  gorras: "Gorras",
};

window.PRODUCTOS = [
  { id: "REM-001", nombre: "Remera básica algodón", categoria: "remeras", precio: 79000, precioMayorista: 55000, talles: ["S", "M", "L", "XL", "XXL"], colores: ["Negro", "Blanco", "Gris"], nuevo: true },
  { id: "REM-002", nombre: "Remera oversize estampada", categoria: "remeras", precio: 99000, precioMayorista: 70000, talles: ["M", "L", "XL"], colores: ["Negro", "Arena"] },
  { id: "REM-003", nombre: "Polo piqué", categoria: "remeras", precio: 119000, precioMayorista: 85000, talles: ["S", "M", "L", "XL"], colores: ["Azul marino", "Blanco", "Bordó"] },
  { id: "REM-004", nombre: "Musculosa deportiva", categoria: "remeras", precio: 69000, precioMayorista: 48000, talles: ["M", "L", "XL"], colores: ["Negro", "Gris"], agotado: true },
  { id: "CAM-001", nombre: "Camisa lino manga larga", categoria: "camisas", precio: 189000, precioMayorista: 135000, talles: ["S", "M", "L", "XL"], colores: ["Blanco", "Celeste", "Beige"], nuevo: true },
  { id: "CAM-002", nombre: "Camisa Oxford", categoria: "camisas", precio: 169000, precioMayorista: 120000, talles: ["M", "L", "XL", "XXL"], colores: ["Celeste", "Blanco"] },
  { id: "CAM-003", nombre: "Camisa manga corta estampada", categoria: "camisas", precio: 149000, precioMayorista: 105000, talles: ["S", "M", "L"], colores: ["Negro floral", "Verde"] },
  { id: "PAN-001", nombre: "Jean slim fit", categoria: "pantalones", precio: 219000, precioMayorista: 160000, talles: ["38", "40", "42", "44", "46"], colores: ["Azul oscuro", "Negro"] },
  { id: "PAN-002", nombre: "Pantalón cargo", categoria: "pantalones", precio: 199000, precioMayorista: 145000, talles: ["38", "40", "42", "44"], colores: ["Verde oliva", "Negro", "Beige"], nuevo: true },
  { id: "PAN-003", nombre: "Chino de gabardina", categoria: "pantalones", precio: 189000, precioMayorista: 135000, talles: ["38", "40", "42", "44", "46"], colores: ["Beige", "Azul marino"] },
  { id: "BER-001", nombre: "Bermuda de jean", categoria: "bermudas", precio: 139000, precioMayorista: 98000, talles: ["38", "40", "42", "44"], colores: ["Azul claro", "Azul oscuro"] },
  { id: "BER-002", nombre: "Short de baño", categoria: "bermudas", precio: 99000, precioMayorista: 69000, talles: ["S", "M", "L", "XL"], colores: ["Negro", "Azul", "Estampado"] },
  { id: "ABR-001", nombre: "Buzo canguro con capucha", categoria: "abrigos", precio: 229000, precioMayorista: 165000, talles: ["M", "L", "XL", "XXL"], colores: ["Negro", "Gris melange"] },
  { id: "ABR-002", nombre: "Campera de jean", categoria: "abrigos", precio: 289000, precioMayorista: 210000, talles: ["M", "L", "XL"], colores: ["Azul"] },
  { id: "GOR-001", nombre: "Gorra trucker", categoria: "gorras", precio: 89000, precioMayorista: 60000, talles: ["Único"], colores: ["Negro", "Blanco/Negro", "Rojo"], nuevo: true },
  { id: "GOR-002", nombre: "Gorra visera plana", categoria: "gorras", precio: 99000, precioMayorista: 68000, talles: ["Único"], colores: ["Negro", "Azul marino"] },
];
