/*
 * Entradas de sección (escenas).
 * Cada sección después de la portada arranca tapada y se destapa con una trama de píxeles
 * (la misma trama roja del telón y de la portada) cuando llega a la pantalla.
 * Recién ahí suben el título, las palabras del texto y las fotos.
 * Además, abajo a la izquierda, un rótulo fijo dice en qué sección estás (02 / Ofertas).
 *
 * Archivo independiente de app.js: solo agrega clases (.escena, .entro) y elementos propios
 * (canvas.escena__trama y .rotulo). Si se quita este archivo y css/entradas.css, la web queda igual que antes.
 */
(function () {
  "use strict";
  var quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (quieto || !("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("con-entradas");

  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var FONDO_PAGINA = [23, 23, 23];   // #171717, el fondo de la página
  var ROJO = [227, 51, 59];   // #e3333b
  var DURACION = 950;

  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function suave(k) { return 1 - Math.pow(1 - k, 3); }
  function dosCifras(n) { return (n < 10 ? "0" : "") + n; }

  var secciones = $$("main > section:not(.portada)");
  if (!secciones.length) return;

  /* ---------- Trama que destapa cada sección ---------- */
  function prepararTrama(sec) {
    var cv = document.createElement("canvas");
    cv.className = "escena__trama";
    cv.setAttribute("aria-hidden", "true");
    sec.insertBefore(cv, sec.firstChild);
    var ctx = cv.getContext("2d");
    var celda = innerWidth < 761 ? 8 : 11;
    var w = 1, h = 1, img = null;
    // la trama tapa con el mismo color de fondo de la sección (algunas son #1c1c1c)
    var m = getComputedStyle(sec).backgroundColor.match(/\d+(\.\d+)?/g);
    var FONDO = m && (m.length < 4 || Number(m[3]) > 0) ? m.slice(0, 3).map(Number) : FONDO_PAGINA;
    // semilla por columna para que el borde no sea una línea recta
    var ruido = [];

    function medir() {
      w = Math.max(1, Math.ceil(cv.clientWidth / celda));
      h = Math.max(1, Math.ceil(cv.clientHeight / celda));
      cv.width = w; cv.height = h;
      img = ctx.createImageData(w, h);
      ruido = [];
      for (var x = 0; x < w; x++) ruido.push(Math.random());
    }

    // k = 0 tapado del todo, k = 1 destapado del todo
    function pintar(k) {
      if (!img) medir();
      var d = img.data;
      var frente = -0.35 + k * 1.75;
      for (var y = 0; y < h; y++) {
        var ny = y / h;
        for (var x = 0; x < w; x++) {
          var nx = x / w;
          var borde = frente + 0.07 * Math.sin(nx * 11 + k * 5) + 0.05 * (ruido[x] - 0.5);
          var v = (ny - borde) / 0.24;
          var b = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
          var i = (y * w + x) * 4;
          if (v > b) { d[i] = FONDO[0]; d[i + 1] = FONDO[1]; d[i + 2] = FONDO[2]; d[i + 3] = 255; }
          else if (v + 0.6 > b) { d[i] = ROJO[0]; d[i + 1] = ROJO[1]; d[i + 2] = ROJO[2]; d[i + 3] = 235; }
          else d[i + 3] = 0;
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    return { cv: cv, medir: medir, pintar: pintar };
  }

  /* ---------- Texto: cada palabra sube desde atrás de una máscara ---------- */
  function partirPalabras(p) {
    if (p.childElementCount || p.dataset.partido) return false;
    var palabras = p.textContent.trim().split(/\s+/);
    p.setAttribute("aria-label", p.textContent.trim());
    p.dataset.partido = "1";
    p.innerHTML = palabras.map(function (pal, i) {
      return '<span class="palabra" aria-hidden="true"><span style="--n:' + i + '">' + pal + "</span></span>";
    }).join(" ");
    return true;
  }

  secciones.forEach(function (sec) {
    sec.classList.add("escena");
    $$("[class*='__cabeza'] > p, [class*='__texto'] > p", sec).forEach(function (p) {
      if (!partirPalabras(p)) p.classList.add("escena__sube");
    });
  });

  /* ---------- Disparar la entrada ---------- */
  var tramas = new Map();
  secciones.forEach(function (sec) {
    var t = prepararTrama(sec);
    t.medir(); t.pintar(0);
    tramas.set(sec, t);
  });

  function entrar(sec) {
    var t = tramas.get(sec);
    if (sec.classList.contains("entro")) return;
    // si el telón de "Ver catálogo" ya está pasando, no hace falta otra cortina encima
    var telon = document.querySelector(".telon.activo");
    if (telon || document.hidden) {
      sec.classList.add("entro");
      t.cv.remove();
      return;
    }
    var t0 = performance.now();
    // el contenido arranca un poco antes de que termine la trama, así se ve salir de atrás
    setTimeout(function () { sec.classList.add("entro"); }, DURACION * 0.15);
    (function cuadro(ahora) {
      var k = Math.min(1, (ahora - t0) / DURACION);
      t.pintar(suave(k));
      if (k < 1) requestAnimationFrame(cuadro);
      else t.cv.remove();
    })(t0);
  }

  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) { io.unobserve(e.target); entrar(e.target); }
    });
  }, { rootMargin: "0px 0px -22% 0px" });
  secciones.forEach(function (sec) { io.observe(sec); });

  addEventListener("resize", function () {
    tramas.forEach(function (t, sec) {
      if (!sec.classList.contains("entro") && t.cv.isConnected) { t.medir(); t.pintar(0); }
    });
  });

  /* ---------- Rótulo fijo: número y nombre de la sección actual ----------
     Cuenta solo las secciones de la vista actual (Tienda o Mayoristas). */
  (function rotulo() {
    function nombreDe(sec) {
      var h = sec.querySelector("h2");
      if (!h) return "";
      var lineas = $$(".linea", h);
      var texto = lineas.length ? lineas.map(function (l) { return l.textContent; }).join(" ") : h.textContent;
      return texto.replace(/\s+/g, " ").trim();
    }
    var el = document.createElement("div");
    el.className = "rotulo";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML =
      '<span class="rotulo__num"><span class="rotulo__rueda" data-rueda></span></span><span class="rotulo__total" data-total></span>' +
      '<span class="rotulo__barra"><span data-rotulo-barra></span></span>' +
      '<span class="rotulo__nombre"><span data-rotulo-nombre></span></span>';
    document.body.appendChild(el);
    var rueda = el.querySelector("[data-rueda]");
    var total = el.querySelector("[data-total]");
    var nombre = el.querySelector("[data-rotulo-nombre]");
    var barra = el.querySelector("[data-rotulo-barra]");
    var visibles = [], clave = "", actual = -1, pendiente = false;

    function contar() {
      visibles = secciones.filter(function (s) { return !s.hidden && s.getClientRects().length; });
      var k = visibles.map(function (s) { return secciones.indexOf(s); }).join(",");
      if (k === clave) return;
      clave = k; actual = -1;
      rueda.innerHTML = visibles.map(function (_, i) { return "<span>" + dosCifras(i + 1) + "</span>"; }).join("");
      total.textContent = "/" + dosCifras(visibles.length);
    }

    function cambiar(i) {
      actual = i;
      rueda.style.transform = "translateY(" + (-i * 100 / visibles.length) + "%)";
      nombre.classList.remove("cambia");
      void nombre.offsetWidth;
      nombre.textContent = nombreDe(visibles[i]);
      nombre.classList.add("cambia");
    }

    function cuadro() {
      pendiente = false;
      contar();
      var medio = innerHeight * 0.5, cual = -1;
      for (var i = 0; i < visibles.length; i++) {
        var r = visibles[i].getBoundingClientRect();
        if (r.top <= medio && r.bottom > medio) { cual = i; break; }
      }
      el.classList.toggle("visible", cual >= 0);
      if (cual < 0) return;
      if (cual !== actual) cambiar(cual);
      var r2 = visibles[cual].getBoundingClientRect();
      var k = Math.min(1, Math.max(0, (medio - r2.top) / Math.max(1, r2.height)));
      barra.style.transform = "scaleX(" + k.toFixed(3) + ")";
    }
    addEventListener("scroll", function () { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } }, { passive: true });
    addEventListener("resize", cuadro);
    document.addEventListener("alstore:vista", function () { requestAnimationFrame(cuadro); });
    cuadro();
  })();
})();
