/*
 * Configuración de la tienda.
 * Cambiá estos datos y la web se actualiza sola, sin tocar el resto del código.
 */
window.TIENDA = {
  nombre: "AL Store",

  // Número de WhatsApp en formato internacional, solo dígitos (595 = Paraguay).
  // PENDIENTE: reemplazar por el número real de la tienda.
  whatsapp: "595981000000",

  instagram: "https://www.instagram.com/al.storepy/",
  linktree: "https://linktr.ee/AL.storepy",

  // Condición para comprar por mayor (se muestra en la web y en el pedido).
  // PENDIENTE: confirmar con la tienda.
  mayoristaMinimo: 6,

  sucursales: [
    {
      nombre: "Villa Elisa",
      direccion: "Dirección a confirmar",
      mapa: "https://www.google.com/maps/search/?api=1&query=AL+Store+Villa+Elisa+Paraguay",
    },
    {
      nombre: "Fernando de la Mora, Zona Sur",
      direccion: "Dirección a confirmar",
      mapa: "https://www.google.com/maps/search/?api=1&query=AL+Store+Fernando+de+la+Mora+Paraguay",
    },
    {
      nombre: "Luque",
      direccion: "Dirección a confirmar",
      mapa: "https://www.google.com/maps/search/?api=1&query=AL+Store+Luque+Paraguay",
    },
  ],

  horario: [
    { dias: "Lunes a viernes", horas: "10:30 a 19:00" },
    { dias: "Sábados", horas: "10:00 a 19:00" },
  ],
};
