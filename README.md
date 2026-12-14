# AL Store, web catálogo

Catálogo de ropa de AL Store (@al.storepy) con pedidos por WhatsApp.

Es una web estática (HTML, CSS y JavaScript, sin instalar nada). Para verla, abrí `index.html` en el navegador. Para publicarla sirve cualquier hosting estático (Vercel, Netlify, GitHub Pages).

## Qué hace

- Catálogo con categorías, buscador y ficha de cada prenda (talle, color, cantidad).
- Precios por menor y por mayor, con el mínimo de prendas para mayorista.
- "Mi pedido": junta prendas, pide nombre y forma de entrega (retiro en sucursal o envío) y abre WhatsApp con el pedido ya escrito.
- Sucursales con horario y link a Google Maps.

## Dónde cambiar cada cosa

| Qué | Archivo |
| --- | --- |
| Números de WhatsApp (por menor y por mayor), redes, mínimo mayorista, sucursales, horario | `js/config.js` |
| Productos, precios, talles, colores, fotos | `js/productos.js` |
| Fotos de productos | `img/productos/` (y poner la ruta en `imagen`) |
| Colores y tipografía | `css/estilos.css` |

## Panel de la tienda (`/admin`)

En `/admin` la tienda carga productos, fotos y stock por talle, y ve los pedidos que llegan desde la web.

- **Productos**: alta, edición y baja; foto (se achica sola antes de subir); precio por menor y por mayor; talles con stock; colores; ocultar de la web; marcar como nuevo ingreso.
- **Pedidos**: cada pedido enviado por WhatsApp queda registrado con un código (`AL-aammdd-XXXX`) que también va en el mensaje. Estados: nuevo, confirmado, pagado, enviado, entregado, cancelado. Al confirmarlo se descuenta el stock; si se cancela, vuelve.
- **Ajustes**: mínimo de prendas para el precio por mayor y categorías.

La web lee el catálogo del panel (`/api/catalogo`); si el panel no responde, usa `js/productos.js`. Los talles sin stock aparecen tachados.

Cómo funciona por dentro:

| Qué | Dónde |
| --- | --- |
| Funciones del servidor | `api/` (Vercel Functions) |
| Datos (catálogo, pedidos, fotos) | Vercel Blob privado `alstore-datos` |
| Contraseña del panel | variable `ADMIN_PASSWORD` en Vercel |
| Panel | `admin/` |
| Conexión de la web con el panel | `js/catalogo-remoto.js` |

Para probar en la compu: `npm install` y `npm run dev`, abrir http://localhost:3000 (la contraseña local es `admin` y los datos quedan en `.datos-local/`).

## Pendiente

- Direcciones escritas de las sucursales (por ahora solo el link al mapa).
- Productos, precios y fotos definitivas (las fotos actuales salen del Instagram de la tienda, en baja resolución).
- Logo en buena calidad (el actual está recortado de una captura de Instagram).
- Conectar el catálogo al sistema de caja (POS) para tomar productos, precios y stock de ahí. El formato de `js/productos.js` ya está pensado para eso: cada producto tiene un `id` que puede ser el código del POS.
