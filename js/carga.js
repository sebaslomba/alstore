/*
 * Carga inicial: "Al" se escribe a mano trazo a trazo (máscara SVG animada en CSS),
 * entra STORE letra por letra y "Moda masculina" abajo.
 * Cuando la página está lista, el logo vuela a su lugar en la barra (arriba a la izquierda)
 * y la capa se desvanece. window.AL_CARGA avisa a app.js cuando arrancar la portada.
 */
(function () {
  "use strict";
  var raiz = document.documentElement;
  var capa = document.querySelector("[data-carga]");
  var avisar;
  window.AL_CARGA = new Promise(function (r) { avisar = r; });
  if (!capa) { raiz.classList.remove("cargando"); avisar(); return; }

  var quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var inicio = Date.now();
  var MINIMO = quieto ? 400 : 1750; // lo justo para ver la firma escribirse y leerla
  var logo = capa.querySelector("[data-carga-logo]");
  var hecho = false;

  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // el logo ahora es SVG en línea (no hay imagen que esperar); si vuelve a ser <img>, se espera
  var imagen = new Promise(function (r) {
    if (logo.tagName !== "IMG" || logo.complete) r(); else { logo.onload = r; logo.onerror = r; }
  });
  var dom = new Promise(function (r) {
    if (document.readyState !== "loading") r(); else document.addEventListener("DOMContentLoaded", r);
  });
  var fuentes = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();

  Promise.race([Promise.all([imagen, dom, fuentes]), esperar(2600)])
    .then(function () { return esperar(Math.max(0, MINIMO - (Date.now() - inicio))); })
    .then(volar);

  function volar() {
    var destino = document.querySelector(".barra__logo img");
    capa.classList.add("sale");
    avisar(); // la portada arranca mientras el logo viaja
    if (!destino || quieto) { setTimeout(terminar, quieto ? 250 : 0); return; }
    var a = logo.getBoundingClientRect();
    var b = destino.getBoundingClientRect();
    var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    logo.style.transform = "translate(" + dx + "px, " + dy + "px) scale(" + (b.width / a.width) + ")";
    logo.addEventListener("transitionend", terminar);
    setTimeout(terminar, 1300);
  }

  function terminar() {
    if (hecho) return;
    hecho = true;
    raiz.classList.remove("cargando");
    capa.classList.add("fin");
    setTimeout(function () { capa.remove(); }, 400);
  }
})();
