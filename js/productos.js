/*
 * Catálogo de productos.
 *
 * Propuesta: fotos tomadas del Instagram de la tienda; nombres y precios de ejemplo. Más adelante esta lista puede salir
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
 *   antes            precio minorista anterior: si está, la prenda sale en "Ofertas" con el precio tachado
 *   candente         puesto en "Lo más candente" (1 = el más pedido). Propuesta: después puede salir de las ventas reales
 *   agotado          true si no hay stock
 */
window.CATEGORIAS = {
  remeras: "Remeras",
  camisas: "Camisas",
  pantalones: "Pantalones",
  bermudas: "Bermudas",
  abrigos: "Buzos y camperas",
  conjuntos: "Conjuntos",
};

window.PRODUCTOS = [
  { id: "REM-010", nombre: "Remera Albirroja Mundial 2026", categoria: "remeras", precio: 129000, precioMayorista: 90000, talles: ["S", "M", "L", "XL", "XXL"], colores: ["Blanco", "Negro"], imagen: "img/productos/remeras-albirroja.jpg", nuevo: true, candente: 1 },
  { id: "REM-001", nombre: "Remera básica Wolfking", categoria: "remeras", precio: 89000, precioMayorista: 62000, talles: ["S", "M", "L", "XL", "XXL"], colores: ["Blanco", "Negro", "Gris"], imagen: "img/productos/remera-blanca.jpg" },
  { id: "REM-002", nombre: "Remera oversize", categoria: "remeras", precio: 99000, precioMayorista: 70000, talles: ["M", "L", "XL"], colores: ["Marrón", "Negro", "Arena"], imagen: "img/productos/remera-marron.jpg", antes: 129000 },
  { id: "REM-003", nombre: "Remera waffle", categoria: "remeras", precio: 109000, precioMayorista: 76000, talles: ["S", "M", "L", "XL"], colores: ["Mostaza", "Celeste", "Crudo"], imagen: "img/productos/remeras-colores.jpg" },
  { id: "REM-004", nombre: "Polo tipo piqué", categoria: "remeras", precio: 129000, precioMayorista: 90000, talles: ["S", "M", "L", "XL"], colores: ["Negro", "Blanco", "Bordó", "Verde"], imagen: "img/productos/polo-negro.jpg" },
  { id: "REM-005", nombre: "Polo con logo bordado", categoria: "remeras", precio: 119000, precioMayorista: 84000, talles: ["S", "M", "L", "XL"], colores: ["Bordó", "Blanco", "Beige", "Verde", "Negro"], imagen: "img/productos/polos-logo.jpg", antes: 149000 },
  { id: "REM-006", nombre: "Musculosa sin mangas", categoria: "remeras", precio: 79000, precioMayorista: 55000, talles: ["M", "L", "XL"], colores: ["Crudo", "Negro"], imagen: "img/productos/musculosa-cruda.jpg" },
  { id: "REM-007", nombre: "Musculosa ribbed", categoria: "remeras", precio: 75000, precioMayorista: 52000, talles: ["S", "M", "L"], colores: ["Verde oliva", "Negro"], imagen: "img/productos/musculosa-verde.jpg", agotado: true },
  { id: "CAM-001", nombre: "Camisa de lino", categoria: "camisas", precio: 189000, precioMayorista: 135000, talles: ["S", "M", "L", "XL"], colores: ["Beige", "Blanco", "Celeste"], imagen: "img/productos/camisa-lino.jpg", nuevo: true },
  { id: "CAM-002", nombre: "Camisa cuello mao manga corta", categoria: "camisas", precio: 149000, precioMayorista: 105000, talles: ["S", "M", "L", "XL"], colores: ["Celeste", "Verde", "Negro", "Crudo"], imagen: "img/productos/camisas-manga-corta.jpg", antes: 189000 },
  { id: "PAN-001", nombre: "Pantalón cargo", categoria: "pantalones", precio: 199000, precioMayorista: 145000, talles: ["38", "40", "42", "44"], colores: ["Crudo", "Negro", "Verde oliva"], imagen: "img/productos/cargo-blanco.jpg", nuevo: true, candente: 3 },
  { id: "PAN-002", nombre: "Jean mom", categoria: "pantalones", precio: 219000, precioMayorista: 160000, talles: ["38", "40", "42", "44", "46"], colores: ["Celeste", "Azul", "Gris"], imagen: "img/productos/jeans.jpg" },
  { id: "PAN-003", nombre: "Pantalón sastrero", categoria: "pantalones", precio: 209000, precioMayorista: 150000, talles: ["38", "40", "42", "44"], colores: ["Negro", "Gris"], imagen: "img/productos/pantalon-negro.jpg", antes: 249000 },
  { id: "BER-001", nombre: "Bermuda de jean", categoria: "bermudas", precio: 139000, precioMayorista: 98000, talles: ["38", "40", "42", "44"], colores: ["Celeste", "Gris oscuro"], imagen: "img/productos/bermudas-jean.jpg" },
  { id: "BER-002", nombre: "Short de algodón", categoria: "bermudas", precio: 99000, precioMayorista: 69000, talles: ["S", "M", "L", "XL"], colores: ["Negro", "Crudo", "Terracota", "Marrón"], imagen: "img/productos/shorts-colores.jpg" },
  { id: "BER-003", nombre: "Bermuda de lino", categoria: "bermudas", precio: 129000, precioMayorista: 90000, talles: ["S", "M", "L", "XL"], colores: ["Rosa viejo", "Celeste", "Crudo", "Gris"], imagen: "img/productos/bermudas-lino.jpg", antes: 159000 },
  { id: "ABR-001", nombre: "Chaqueta de gabardina", categoria: "abrigos", precio: 289000, precioMayorista: 210000, talles: ["M", "L", "XL"], colores: ["Beige", "Negro"], imagen: "img/productos/chaqueta-beige.jpg", nuevo: true },
  { id: "ABR-002", nombre: "Buzo Wolfking Mundial", categoria: "abrigos", precio: 229000, precioMayorista: 165000, talles: ["M", "L", "XL", "XXL"], colores: ["Crudo"], imagen: "img/productos/buzo-wolfking.jpg", candente: 2 },
  { id: "ABR-003", nombre: "Buzo canguro con capucha", categoria: "abrigos", precio: 219000, precioMayorista: 158000, talles: ["M", "L", "XL", "XXL"], colores: ["Bordó", "Blanco", "Negro", "Azul", "Verde agua"], imagen: "img/productos/buzos-capucha.jpg", candente: 5 },
  { id: "ABR-004", nombre: "Campera rompevientos", categoria: "abrigos", precio: 259000, precioMayorista: 185000, talles: ["M", "L", "XL"], colores: ["Azul marino"], imagen: "img/productos/campera-azul.jpg", antes: 329000 },
  { id: "CON-001", nombre: "Conjunto de lino remera y short", categoria: "conjuntos", precio: 219000, precioMayorista: 155000, talles: ["S", "M", "L", "XL"], colores: ["Crudo", "Arena"], imagen: "img/productos/conjunto-lino.jpg", nuevo: true, candente: 4 },
];
