/*
 * Conecta la web con el panel (/admin).
 * 1. Trae el catálogo cargado en el panel (precios, fotos, talles agotados) y reemplaza al de js/productos.js.
 *    Si el panel no responde a tiempo, la web sigue con js/productos.js.
 * 2. Después arranca js/app.js.
 * 3. Expone ALSTORE.registrarPedido(), que guarda el pedido en el panel antes de abrir WhatsApp.
 */
(function () {
  "use strict";
  var ESPERA = 2500;
  var listo = false;

  function arrancar() {
    if (listo) return;
    listo = true;
    var s = document.createElement("script");
    s.src = "js/app.js";
    document.body.appendChild(s);
  }

  function aplicar(datos) {
    if (!datos || !Array.isArray(datos.productos) || !datos.productos.length) return;
    window.PRODUCTOS = datos.productos;
    if (datos.categorias) window.CATEGORIAS = datos.categorias;
    if (datos.ajustes && datos.ajustes.mayoristaMinimo) window.TIENDA.mayoristaMinimo = datos.ajustes.mayoristaMinimo;
    window.ALSTORE.conectado = true;
    if (datos.ajustes && datos.ajustes.ofertasActivas === false) apagarOfertas();
  }

  // Ofertas apagadas desde el panel: se saca el link "Ofertas" del menú y los botones que llevaban ahí
  // apuntan a la primera sección que sí se ve.
  function apagarOfertas() {
    document.documentElement.classList.add("sin-ofertas");
    var arreglar = function () {
      var destino = document.querySelector("main section[id]:not([hidden]):not(#ofertas)");
      document.querySelectorAll('a[href="#ofertas"]').forEach(function (a) {
        if (a.closest("nav")) a.hidden = true;
        else if (destino) a.setAttribute("href", "#" + destino.id);
      });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arreglar); else arreglar();
    setTimeout(arreglar, 400);
  }

  window.ALSTORE = {
    conectado: false,

    // Código corto que el cliente ve en el mensaje de WhatsApp y la tienda busca en el panel: AL-aammdd-XXXX
    nuevoCodigo: function () {
      var d = new Date();
      var f = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
      var letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      var r = "";
      var azar = new Uint32Array(4);
      (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(azar) : azar.forEach(function (_, i) { azar[i] = Math.random() * 1e9; });
      for (var i = 0; i < 4; i++) r += letras[azar[i] % letras.length];
      return "AL-" + f + "-" + r;
    },

    // No frena al cliente: se manda en segundo plano y WhatsApp se abre igual.
    registrarPedido: function (pedido) {
      if (!window.ALSTORE.conectado) return;
      try {
        fetch("/api/pedidos", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(pedido),
          keepalive: true,
        }).catch(function () {});
      } catch (e) { /* sin conexión: el pedido igual llega por WhatsApp */ }
    },
  };

  var temporizador = setTimeout(arrancar, ESPERA);
  if (location.protocol === "file:" || !window.fetch) { clearTimeout(temporizador); arrancar(); return; }
  fetch("/api/catalogo", { headers: { accept: "application/json" } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (datos) { if (!listo) aplicar(datos); })
    .catch(function () {})
    .then(function () { clearTimeout(temporizador); arrancar(); });
})();
