/*
 * Configuración de la tienda.
 * Cambiá estos datos y la web se actualiza sola, sin tocar el resto del código.
 */
window.TIENDA = {
  nombre: "AL Store",

  // Números de WhatsApp en formato internacional, solo dígitos (595 = Paraguay).
  // Los pedidos por menor van al primero y los pedidos por mayor al segundo.
  whatsapp: "595986562090",
  whatsappMayorista: "595981261064",

  instagram: "https://www.instagram.com/al.storepy/",
  tiktok: "https://www.tiktok.com/@al.storepy",
  linktree: "https://linktr.ee/AL.storepy",

  // Condición para comprar por mayor (se muestra en la web y en el pedido).
  // PENDIENTE: confirmar con la tienda.
  mayoristaMinimo: 6,

  // "direccion" es opcional: si queda vacía, solo se muestra el link al mapa.
  sucursales: [
    {
      nombre: "Villa Elisa",
      direccion: "",
      mapa: "https://maps.app.goo.gl/T5rhssEyLoFkuWb58",
    },
    {
      nombre: "Fernando de la Mora, Zona Sur",
      direccion: "",
      mapa: "https://maps.app.goo.gl/7C4zbqsKKQki3UWh9",
    },
    {
      nombre: "Luque",
      direccion: "",
      mapa: "https://maps.app.goo.gl/Vybuv33xHJEF2t2g6",
    },
  ],

  horario: [
    { dias: "Lunes a viernes", horas: "10:30 a 19:00" },
    { dias: "Sábados", horas: "10:00 a 19:00" },
  ],
};
