(function () {
  "use strict";
  document.documentElement.classList.add("js");

  var T = window.TIENDA;
  var PRODUCTOS = window.PRODUCTOS;
  var CATEGORIAS = window.CATEGORIAS;
  var CLAVE_PEDIDO = "alstore-pedido";
  var CLAVE_MODO = "alstore-modo";

  // Dibujos de línea que se muestran mientras no haya foto del producto.
  var DIBUJOS = {
    remeras: '<path d="M38 18 22 26 12 46l14 7 6-10v59h56V43l6 10 14-7-10-20-16-8c-3 7-11 12-22 12S41 25 38 18Z"/>',
    camisas: '<path d="M40 16 22 24 12 46l14 6 6-10v60h56V42l6 10 14-6-10-22-18-8-8 10h-24Z"/><path d="M48 26 60 40l12-14M60 40v62"/><circle cx="64" cy="52" r="1.5"/><circle cx="64" cy="66" r="1.5"/><circle cx="64" cy="80" r="1.5"/>',
    pantalones: '<path d="M34 14h52l6 90H70L60 46l-10 58H28Z"/><path d="M34 24h52M44 24v10M76 24v10"/>',
    bermudas: '<path d="M30 30h60l6 48H68l-8-24-8 24H24Z"/><path d="M30 40h60"/>',
    abrigos: '<path d="M42 14c4 8 10 12 18 12s14-4 18-12l16 8 12 50-14 4-6-26v56H34V50l-6 26-14-4 12-50Z"/><path d="M60 26v76M46 72h10M64 72h10"/>',
    gorras: '<path d="M26 74c0-22 15-38 34-38s34 16 34 38Z"/><path d="M60 36v38M26 74c-6 0-12 2-12 6s34 6 46 0"/><circle cx="60" cy="34" r="3"/>',
  };

  function dibujo(cat) {
    return '<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
      (DIBUJOS[cat] || DIBUJOS.remeras) + "</svg>";
  }

  function gs(n) {
    return "Gs. " + Math.round(n).toLocaleString("es-PY").replace(/,/g, ".");
  }

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function linkWhatsApp(texto, mayorista) {
    var numero = mayorista && T.whatsappMayorista ? T.whatsappMayorista : T.whatsapp;
    return "https://wa.me/" + numero + (texto ? "?text=" + encodeURIComponent(texto) : "");
  }
  function leer(clave, def) {
    try { var v = localStorage.getItem(clave); return v ? JSON.parse(v) : def; } catch (e) { return def; }
  }
  function guardar(clave, v) {
    try { localStorage.setItem(clave, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ }
  }

  var estado = {
    categoria: "todo",
    busqueda: "",
    mostrar: 0,
    modo: leer(CLAVE_MODO, "minorista"),
    pedido: leer(CLAVE_PEDIDO, []),
  };

  function precio(p) { return estado.modo === "mayorista" ? p.precioMayorista : p.precio; }
  function porId(id) { return PRODUCTOS.find(function (p) { return p.id === id; }); }

  /* ---------- Datos fijos de la tienda ---------- */
  $$("[data-whatsapp-general]").forEach(function (a) {
    a.href = linkWhatsApp("Hola AL Store, quería hacer una consulta.");
  });
  $$("[data-whatsapp-mayorista]").forEach(function (a) {
    a.href = linkWhatsApp("Hola AL Store, quería consultar por compras por mayor.", true);
  });
  $$("[data-link-instagram]").forEach(function (a) { a.href = T.instagram; });
  $$("[data-link-linktree]").forEach(function (a) { a.href = T.linktree; });
  $$("[data-link-tiktok]").forEach(function (a) { a.href = T.tiktok; });
  $$("[data-texto-mayorista]").forEach(function (el) {
    el.textContent = "Desde " + T.mayoristaMinimo + " prendas surtidas";
  });

  $("[data-sucursales]").innerHTML = T.sucursales.map(function (s) {
    return '<li class="sucursal"><h3>' + esc(s.nombre) + "</h3>" + (s.direccion ? "<p>" + esc(s.direccion) + "</p>" : "") +
      '<a href="' + esc(s.mapa) + '" target="_blank" rel="noopener">Cómo llegar</a></li>';
  }).join("");
  $("[data-horario]").innerHTML = T.horario.map(function (h) {
    return "<dt>" + esc(h.dias) + "</dt><dd>" + esc(h.horas) + "</dd>";
  }).join("");
  $("[data-select-sucursal]").innerHTML = T.sucursales.map(function (s) {
    return "<option>" + esc(s.nombre) + "</option>";
  }).join("");

  /* ---------- Catálogo ---------- */
  var contCats = $("[data-categorias]");
  var cats = [["todo", "Todo"]].concat(Object.keys(CATEGORIAS).map(function (k) { return [k, CATEGORIAS[k]]; }));
  contCats.innerHTML = cats.map(function (c) {
    return '<button type="button" role="tab" data-cat="' + c[0] + '" aria-selected="' + (c[0] === "todo") + '">' + esc(c[1]) + "</button>";
  }).join("");
  function elegirCategoria(cat) {
    estado.categoria = cat;
    estado.mostrar = 0;
    $$("[data-cat]", contCats).forEach(function (x) {
      x.setAttribute("aria-selected", x.dataset.cat === cat);
      if (x.dataset.cat === cat) contCats.scrollTo({ left: x.offsetLeft - contCats.offsetLeft - 16, behavior: "smooth" });
    });
    pintarGrilla();
  }
  // Si la barra de categorías está pegada arriba, al cambiar volvemos al inicio de la grilla
  function subirAGrilla() {
    var g = $("[data-grilla]");
    var tope = contCats.getBoundingClientRect().bottom + 12;
    if (g.getBoundingClientRect().top < tope) {
      window.scrollTo({ top: window.scrollY + g.getBoundingClientRect().top - tope, behavior: sinMovimiento ? "auto" : "smooth" });
    }
  }
  contCats.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cat]");
    if (!b) return;
    elegirCategoria(b.dataset.cat);
    subirAGrilla();
  });

  // La barra de categorías se pega debajo de la barra superior
  var barra = $(".barra");
  function medirBarra() { document.documentElement.style.setProperty("--alto-barra", barra.offsetHeight + "px"); }
  medirBarra(); addEventListener("resize", medirBarra);
  var centinela = document.createElement("div");
  centinela.setAttribute("aria-hidden", "true");
  contCats.parentNode.insertBefore(centinela, contCats);
  var pendiente = false;
  function revisarPegada() {
    pendiente = false;
    contCats.classList.toggle("pegada", centinela.getBoundingClientRect().top < barra.offsetHeight - 1);
  }
  addEventListener("scroll", function () { if (!pendiente) { pendiente = true; requestAnimationFrame(revisarPegada); } }, { passive: true });
  revisarPegada();

  // Accesos por categoría con foto
  (function rubros() {
    var cont = $("[data-rubros]");
    if (!cont) return;
    cont.innerHTML = Object.keys(CATEGORIAS).map(function (k) {
      var de = PRODUCTOS.filter(function (p) { return p.categoria === k; });
      if (!de.length) return "";
      var conFoto = de.filter(function (p) { return p.imagen && !p.agotado; });
      var foto = conFoto.length ? '<img src="' + esc(conFoto[0].imagen) + '" alt="" loading="lazy">' : dibujo(k);
      return '<button type="button" class="rubro" data-rubro="' + k + '">' +
        '<span class="rubro__foto">' + foto + "</span>" +
        '<span class="rubro__texto"><strong>' + esc(CATEGORIAS[k]) + "</strong><small>" + de.length + (de.length === 1 ? " modelo" : " modelos") + "</small></span>" +
        '<svg class="rubro__flecha" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' +
        "</button>";
    }).join("");
    cont.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rubro]");
      if (!b) return;
      elegirCategoria(b.dataset.rubro);
      var cat = $("#catalogo");
      window.scrollTo({ top: window.scrollY + cat.getBoundingClientRect().top - barra.offsetHeight, behavior: sinMovimiento ? "auto" : "smooth" });
    });
  })();

  $("[data-buscador]").addEventListener("input", function (e) {
    estado.busqueda = e.target.value.trim().toLowerCase();
    estado.mostrar = 0;
    pintarGrilla();
  });

  function normal(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  function pintarGrilla() {
    var q = normal(estado.busqueda);
    var lista = PRODUCTOS.filter(function (p) {
      if (estado.categoria !== "todo" && p.categoria !== estado.categoria) return false;
      if (!q) return true;
      return normal(p.nombre + " " + CATEGORIAS[p.categoria] + " " + p.colores.join(" ")).indexOf(q) !== -1;
    });
    // Mostramos filas completas y el resto con "Ver más"
    var total = lista.length;
    var lote = tandaGrilla();
    if (!estado.mostrar) estado.mostrar = lote;
    lista = lista.slice(0, estado.mostrar);
    var resto = total - lista.length;
    $("[data-ver-mas]").hidden = resto <= 0;
    $("[data-ver-mas-boton]").textContent = "Ver más prendas (" + resto + ")";
    $("[data-grilla]").innerHTML = lista.map(function (p) {
      var foto = p.imagen ? '<img src="' + esc(p.imagen) + '" alt="" loading="lazy">' : dibujo(p.categoria);
      var etiquetas = '<span class="etiqueta">' + esc(CATEGORIAS[p.categoria]) + "</span>" +
        (p.agotado ? '<span class="etiqueta etiqueta--agotado">Agotado</span>'
          : p.nuevo ? '<span class="etiqueta etiqueta--nuevo">Nuevo ingreso</span>' : "");
      var extra = estado.modo === "mayorista" ? "<small>por mayor</small>" : "";
      return '<li class="prenda' + (p.agotado ? " prenda--agotado" : "") + '">' +
        '<button type="button" class="prenda__boton" data-abrir="' + esc(p.id) + '">' +
        '<div class="prenda__foto">' + foto + "</div>" +
        '<div class="prenda__datos"><div class="prenda__etiquetas">' + etiquetas + "</div>" +
        '<p class="prenda__nombre">' + esc(p.nombre) + "</p>" +
        '<p class="prenda__precio">' + gs(precio(p)) + extra + "</p></div>" +
        "</button></li>";
    }).join("");
    $("[data-vacio]").hidden = lista.length > 0;
    revelar();
  }

  function tandaGrilla() {
    var cols = getComputedStyle($("[data-grilla]")).gridTemplateColumns.split(" ").filter(Boolean).length || 4;
    return cols * (cols <= 2 ? 4 : 3);
  }
  $("[data-ver-mas-boton]").addEventListener("click", function () {
    estado.mostrar += tandaGrilla();
    pintarGrilla();
  });

  $("[data-grilla]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-abrir]");
    if (b) abrirFicha(b.dataset.abrir);
  });

  /* ---------- Por menor / por mayor ---------- */
  function pintarModo() {
    $$("[data-modo]").forEach(function (b) { b.setAttribute("aria-checked", b.dataset.modo === estado.modo); });
    var aviso = $("[data-aviso-mayorista]");
    aviso.hidden = estado.modo !== "mayorista";
    aviso.textContent = "Precios por mayor a partir de " + T.mayoristaMinimo +
      " prendas surtidas en el mismo pedido. Si llevás menos, se cobra el precio por menor.";
  }
  $$("[data-modo]").forEach(function (b) {
    b.addEventListener("click", function () {
      estado.modo = b.dataset.modo;
      guardar(CLAVE_MODO, estado.modo);
      pintarModo(); pintarGrilla(); pintarPedido();
    });
  });

  /* ---------- Ficha de producto ---------- */
  var ficha = $("[data-ficha]");
  var sel = { id: null, talle: null, color: null, cant: 1 };

  // "agotados": opciones que se muestran tachadas y no se pueden elegir (talles sin stock en el panel).
  function opciones(cont, valores, clave, agotados) {
    agotados = agotados || [];
    cont.innerHTML = valores.map(function (v) {
      var sin = agotados.indexOf(v) !== -1;
      return '<button type="button" aria-pressed="false" data-valor="' + esc(v) + '"' +
        (sin ? ' disabled class="sin-stock" title="Agotado"' : "") + ">" + esc(v) + "</button>";
    }).join("");
    cont.onclick = function (e) {
      var b = e.target.closest("[data-valor]");
      if (!b) return;
      sel[clave] = b.dataset.valor;
      $$("[data-valor]", cont).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      $("[data-ficha-error]").textContent = "";
    };
    // Si hay una sola opción, queda elegida.
    if (valores.length === 1 && !agotados.length) { sel[clave] = valores[0]; cont.firstChild.setAttribute("aria-pressed", "true"); }
  }

  function abrirFicha(id) {
    var p = porId(id);
    if (!p) return;
    sel = { id: id, talle: null, color: null, cant: 1 };
    $("[data-ficha-foto]").innerHTML = p.imagen ? '<img src="' + esc(p.imagen) + '" alt="' + esc(p.nombre) + '">' : dibujo(p.categoria);
    $("[data-ficha-cat]").textContent = CATEGORIAS[p.categoria];
    $("[data-ficha-nombre]").textContent = p.nombre;
    $("[data-ficha-precio]").innerHTML = gs(p.precio) + " por menor" +
      "<small>" + gs(p.precioMayorista) + " por mayor, desde " + T.mayoristaMinimo + " prendas surtidas</small>";
    opciones($("[data-ficha-talles]"), p.talles, "talle", p.tallesAgotados);
    opciones($("[data-ficha-colores]"), p.colores, "color");
    $("[data-ficha-cant]").textContent = "1";
    $("[data-ficha-error]").textContent = p.agotado ? "Sin stock por ahora. Consultanos por WhatsApp cuándo vuelve." : "";
    $("[data-agregar]").disabled = !!p.agotado;
    ficha.showModal();
  }

  $$("[data-cant]", ficha).forEach(function (b) {
    b.addEventListener("click", function () {
      sel.cant = Math.max(1, Math.min(99, sel.cant + Number(b.dataset.cant)));
      $("[data-ficha-cant]").textContent = sel.cant;
    });
  });
  ficha.addEventListener("click", function (e) { if (e.target === ficha) ficha.close(); });

  function faltaElegir() {
    var falta = [];
    if (!sel.talle) falta.push("el talle");
    if (!sel.color) falta.push("el color");
    if (falta.length) { $("[data-ficha-error]").textContent = "Elegí " + falta.join(" y ") + "."; return true; }
    return false;
  }

  $("[data-agregar]").addEventListener("click", function () {
    if (faltaElegir()) return;
    var existente = estado.pedido.find(function (i) { return i.id === sel.id && i.talle === sel.talle && i.color === sel.color; });
    if (existente) existente.cant += sel.cant; else estado.pedido.push({ id: sel.id, talle: sel.talle, color: sel.color, cant: sel.cant });
    guardar(CLAVE_PEDIDO, estado.pedido);
    pintarPedido();
    ficha.close();
    var c = $("[data-contador]"); c.classList.remove("salto"); void c.offsetWidth; c.classList.add("salto");
    avisar("Agregado a tu pedido");
  });

  $("[data-consultar]").addEventListener("click", function () {
    var p = porId(sel.id);
    var texto = "Hola AL Store, quería consultar por: " + p.nombre + " (" + p.id + ")";
    if (sel.talle) texto += ", talle " + sel.talle;
    if (sel.color) texto += ", color " + sel.color;
    window.open(linkWhatsApp(texto + ".", estado.modo === "mayorista"), "_blank", "noopener");
  });

  /* ---------- Pedido ---------- */
  var pedido = $("[data-pedido]");
  $$("[data-abrir-pedido]").forEach(function (b) { b.addEventListener("click", function () { pedido.showModal(); }); });
  pedido.addEventListener("click", function (e) { if (e.target === pedido) pedido.close(); });

  function unidades() { return estado.pedido.reduce(function (s, i) { return s + i.cant; }, 0); }
  function aplicaMayorista() { return estado.modo === "mayorista" && unidades() >= T.mayoristaMinimo; }
  function precioPedido(p) { return aplicaMayorista() ? p.precioMayorista : p.precio; }

  function pintarPedido() {
    estado.pedido = estado.pedido.filter(function (i) { return porId(i.id); });
    var n = unidades();
    $("[data-contador]").textContent = n;
    $("[data-pedido-vacio]").hidden = n > 0;
    $("[data-pedido-form]").hidden = n === 0;
    $("[data-pedido-items]").innerHTML = estado.pedido.map(function (i, idx) {
      var p = porId(i.id);
      return '<li class="item"><div><div class="item__nombre">' + esc(p.nombre) + '</div><div class="item__detalle">Talle ' +
        esc(i.talle) + " · " + esc(i.color) + '</div></div><div class="item__precio">' + gs(precioPedido(p) * i.cant) + "</div>" +
        '<div class="item__acciones"><div class="cantidad__control" role="group" aria-label="Cantidad de ' + esc(p.nombre) + '">' +
        '<button type="button" data-item="' + idx + '" data-delta="-1" aria-label="Uno menos">−</button><output>' + i.cant +
        '</output><button type="button" data-item="' + idx + '" data-delta="1" aria-label="Uno más">+</button></div>' +
        '<button type="button" class="item__quitar" data-quitar="' + idx + '">Quitar</button></div></li>';
    }).join("");
    var total = estado.pedido.reduce(function (s, i) { return s + precioPedido(porId(i.id)) * i.cant; }, 0);
    $("[data-pedido-total]").textContent = gs(total);
    $("[data-pedido-modo]").textContent = n + (n === 1 ? " prenda" : " prendas") + (aplicaMayorista() ? ", precio por mayor" : ", precio por menor");
    var faltan = T.mayoristaMinimo - n;
    $("[data-pedido-nota]").textContent = estado.modo === "mayorista" && faltan > 0
      ? "Te " + (faltan === 1 ? "falta 1 prenda" : "faltan " + faltan + " prendas") + " para el precio por mayor." : "";
  }

  $("[data-pedido-items]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-item],[data-quitar]");
    if (!b) return;
    if (b.dataset.quitar !== undefined) {
      estado.pedido.splice(Number(b.dataset.quitar), 1);
    } else {
      var it = estado.pedido[Number(b.dataset.item)];
      it.cant += Number(b.dataset.delta);
      if (it.cant < 1) estado.pedido.splice(Number(b.dataset.item), 1);
    }
    guardar(CLAVE_PEDIDO, estado.pedido);
    pintarPedido();
  });

  var form = $("[data-pedido-form]");
  form.addEventListener("change", function (e) {
    if (e.target.name !== "entrega") return;
    var envio = e.target.value === "envio";
    $("[data-campo-sucursal]").hidden = envio;
    $("[data-campo-ciudad]").hidden = !envio;
    form.direccion.required = envio;
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var datos = new FormData(form);
    // Con el panel conectado, el pedido queda registrado con un código que también va en el mensaje.
    var codigo = window.ALSTORE && window.ALSTORE.conectado ? window.ALSTORE.nuevoCodigo() : "";
    var lineas = ["Hola AL Store, quiero hacer este pedido" + (codigo ? " (" + codigo + ")" : "") + ":", ""];
    estado.pedido.forEach(function (i) {
      var p = porId(i.id);
      lineas.push("• " + i.cant + " x " + p.nombre + " (" + p.id + "), talle " + i.talle + ", " + i.color + ": " + gs(precioPedido(p) * i.cant));
    });
    lineas.push("", "Total: " + $("[data-pedido-total]").textContent + " (" + (aplicaMayorista() ? "por mayor" : "por menor") + ")");
    lineas.push("Nombre: " + datos.get("nombre"));
    lineas.push(datos.get("entrega") === "envio" ? "Envío a: " + datos.get("direccion") : "Retiro en sucursal " + datos.get("sucursal"));
    if (codigo) {
      window.ALSTORE.registrarPedido({
        codigo: codigo,
        modo: estado.modo,
        items: estado.pedido,
        cliente: { nombre: datos.get("nombre"), entrega: datos.get("entrega"), sucursal: datos.get("sucursal"), direccion: datos.get("direccion") },
      });
    }
    window.open(linkWhatsApp(lineas.join("\n"), estado.modo === "mayorista"), "_blank", "noopener");
  });

  /* ---------- Aviso ---------- */
  var tAviso;
  function avisar(texto) {
    var a = $("[data-aviso]");
    a.textContent = texto; a.classList.add("visible");
    clearTimeout(tAviso); tAviso = setTimeout(function () { a.classList.remove("visible"); }, 2200);
  }

  /* ---------- Animaciones ---------- */
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Las prendas aparecen al entrar en pantalla, una tras otra
  var observador = ("IntersectionObserver" in window && !sinMovimiento) ? new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("visible"); observador.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px" }) : null;
  function revelar() {
    $$(".prenda").forEach(function (el, i) {
      if (!observador) { el.classList.add("visible"); return; }
      el.style.setProperty("--retraso", (i % 4) * 0.08 + "s");
      observador.observe(el);
    });
  }

  // Luz que sigue al cursor sobre cada tarjeta
  $("[data-grilla]").addEventListener("pointermove", function (e) {
    var card = e.target.closest(".prenda");
    if (!card) return;
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (e.clientX - r.left) + "px");
    card.style.setProperty("--my", (e.clientY - r.top) + "px");
  });

  // Entrada de la portada: el título sube línea por línea cuando ya cargó la fuente
  (function entradaPortada() {
    var portada = $(".portada");
    function listo() { portada.classList.add("listo"); }
    if (document.fonts && document.fonts.ready) {
      Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 1200); })]).then(function () {
        requestAnimationFrame(listo);
      });
    } else { listo(); }
  })();

  // Títulos de sección que suben al entrar en pantalla
  (function titulos() {
    var tit = $$(".titulo-seccion");
    if (!("IntersectionObserver" in window) || sinMovimiento) { tit.forEach(function (t) { t.classList.add("visible"); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -10% 0px" });
    tit.forEach(function (t) { io.observe(t); });
  })();

  // Fotos de la portada: pila de vidrio que va rotando
  (function pila() {
    var cont = $("[data-pila]");
    if (!cont) return;
    var fotos = $$("img", cont);
    var orden = fotos.map(function (_, i) { return i; });
    function ubicar() { orden.forEach(function (idx, pos) { fotos[idx].dataset.pos = String(Math.min(pos, 3)); }); }
    ubicar();
    if (sinMovimiento || fotos.length < 2) return;
    var pausa = false;
    cont.parentNode.addEventListener("pointerenter", function () { pausa = true; });
    cont.parentNode.addEventListener("pointerleave", function () { pausa = false; });
    setInterval(function () {
      if (pausa || document.hidden) return;
      var frente = fotos[orden[0]];
      frente.dataset.pos = "sale";
      orden.push(orden.shift());
      orden.forEach(function (idx, pos) { if (pos < orden.length - 1) fotos[idx].dataset.pos = String(Math.min(pos, 3)); });
      // la que salió vuelve al fondo sin que se vea el viaje
      setTimeout(function () {
        frente.style.transition = "none";
        frente.dataset.pos = "3";
        void frente.offsetWidth;
        frente.style.transition = "";
      }, 1150);
    }, 3600);
  })();

  // Cursor de vidrio con estela roja, y botones que se acercan al mouse
  (function cursor() {
    var fino = window.matchMedia("(pointer: fine)").matches;
    if (!fino || sinMovimiento) return;
    var c = $("[data-cursor]"), txt = $("[data-cursor-texto]");
    var cv = $("[data-estela]"), ctx = cv.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var mx = -100, my = -100, cx = -100, cy = -100;
    var puntos = [];
    function medir() { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    medir(); addEventListener("resize", medir);

    document.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      mx = e.clientX; my = e.clientY;
      c.classList.add("activo");
      var ult = puntos[puntos.length - 1];
      if (ult && Math.hypot(ult.x - mx, ult.y - my) > 140) puntos = [];
      puntos.push({ x: mx, y: my, t: performance.now() });
      var el = e.target.closest ? e.target.closest(".prenda__boton, .rubro, a, button, [role=option], input, select, label") : null;
      var esPrenda = el && (el.classList.contains("prenda__boton") || el.classList.contains("rubro"));
      c.classList.toggle("ver", !!esPrenda);
      c.classList.toggle("sobre", !!el && !esPrenda);
      txt.textContent = esPrenda ? "Ver" : "";
    });
    document.addEventListener("pointerleave", function () { c.classList.remove("activo"); });

    function bucle(ahora) {
      cx += (mx - cx) * 0.2; cy += (my - cy) * 0.2;
      c.style.transform = "translate3d(" + cx + "px," + cy + "px,0)";
      // estela tipo cometa: se desvanece en 350 ms
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      puntos = puntos.filter(function (p) { return ahora - p.t < 350; });
      for (var i = 1; i < puntos.length; i++) {
        var a = puntos[i - 1], b = puntos[i];
        var vida = 1 - (ahora - b.t) / 350;
        ctx.strokeStyle = "rgba(227, 51, 59," + (vida * 0.55) + ")";
        ctx.lineWidth = vida * 5;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      requestAnimationFrame(bucle);
    }
    requestAnimationFrame(bucle);

    // Botones magnéticos
    $$(".portada .boton, .barra__pedido").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * 0.25;
        var dy = (e.clientY - (r.top + r.height / 2)) * 0.35;
        b.style.transform = "translate(" + dx + "px," + dy + "px)";
      });
      b.addEventListener("pointerleave", function () {
        b.style.transition = "transform .5s cubic-bezier(.16, 1, .3, 1), background .2s, box-shadow .2s, border-color .2s";
        b.style.transform = "";
        setTimeout(function () { b.style.transition = ""; }, 500);
      });
    });
  })();

  /* ---------- Buscador rápido (tecla /) ---------- */
  var paleta = $("[data-paleta]");
  var pInput = $("[data-paleta-input]");
  var pLista = $("[data-paleta-lista]");
  var pResultados = [];
  var pSel = 0;

  function pintarPaleta() {
    var q = normal(pInput.value.trim());
    pResultados = PRODUCTOS.filter(function (p) {
      return !q || normal(p.nombre + " " + CATEGORIAS[p.categoria] + " " + p.colores.join(" ")).indexOf(q) !== -1;
    }).slice(0, 8);
    pSel = Math.min(pSel, Math.max(0, pResultados.length - 1));
    if (!pResultados.length) {
      pLista.innerHTML = '<li class="paleta__vacio">No hay prendas con esa palabra. Probá con "jean", "lino" o "buzo".</li>';
      pInput.removeAttribute("aria-activedescendant");
      return;
    }
    pLista.innerHTML = pResultados.map(function (p, i) {
      var foto = p.imagen ? '<img src="' + esc(p.imagen) + '" alt="">' : dibujo(p.categoria);
      return '<li role="option" id="pal-' + i + '" data-pal="' + i + '" aria-selected="' + (i === pSel) + '">' + foto +
        "<span>" + esc(p.nombre) + "<small>" + esc(CATEGORIAS[p.categoria]) + (p.agotado ? ", agotado" : "") + "</small></span>" +
        "<strong>" + gs(precio(p)) + "</strong></li>";
    }).join("");
    pInput.setAttribute("aria-activedescendant", "pal-" + pSel);
    var activo = document.getElementById("pal-" + pSel);
    if (activo) activo.scrollIntoView({ block: "nearest" });
  }
  function abrirPaleta() {
    pInput.value = ""; pSel = 0; pintarPaleta(); paleta.showModal(); pInput.focus();
  }
  function elegirPaleta(i) {
    var p = pResultados[i];
    if (!p) return;
    paleta.close(); abrirFicha(p.id);
  }
  $$("[data-abrir-paleta]").forEach(function (b) { b.addEventListener("click", abrirPaleta); });
  pInput.addEventListener("input", function () { pSel = 0; pintarPaleta(); });
  pInput.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); pSel = Math.min(pSel + 1, pResultados.length - 1); pintarPaleta(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); pSel = Math.max(pSel - 1, 0); pintarPaleta(); }
    else if (e.key === "Enter") { e.preventDefault(); elegirPaleta(pSel); }
  });
  pLista.addEventListener("click", function (e) {
    var li = e.target.closest("[data-pal]");
    if (li) elegirPaleta(Number(li.dataset.pal));
  });
  paleta.addEventListener("click", function (e) { if (e.target === paleta) paleta.close(); });
  document.addEventListener("keydown", function (e) {
    var escribiendo = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if ((e.key === "/" && !escribiendo) || (e.key === "k" && (e.metaKey || e.ctrlKey))) {
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault(); abrirPaleta();
    }
  });

  /* ---------- Fondo de la portada: luz roja tramada ---------- */
  (function fondo() {
    var cv = $("[data-fondo]");
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d");
    var ESCALA = 4; // cada punto de la trama ocupa 4 px de pantalla
    var bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    var quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var w, h, img, t0 = performance.now(), visible = true;
    var px = 0.72, py = 0.35, objX = null, objY = null; // foco que sigue al cursor
    cv.parentNode.addEventListener("pointermove", function (e) {
      var r = cv.getBoundingClientRect();
      objX = (e.clientX - r.left) / r.width; objY = (e.clientY - r.top) / r.height;
    });
    cv.parentNode.addEventListener("pointerleave", function () { objX = objY = null; });

    function medir() {
      w = Math.max(1, Math.ceil(cv.clientWidth / ESCALA));
      h = Math.max(1, Math.ceil(cv.clientHeight / ESCALA));
      cv.width = w; cv.height = h;
      img = ctx.createImageData(w, h);
    }
    function cuadro(ahora) {
      var t = (ahora - t0) / 1000;
      var d = img.data;
      // Dos focos de luz que se mueven despacio
      var baseX = 0.38 + 0.08 * Math.sin(t * 0.35), baseY = 0.35 + 0.1 * Math.cos(t * 0.27);
      px += ((objX === null ? baseX : objX) - px) * 0.06;
      py += ((objY === null ? baseY : objY) - py) * 0.06;
      var ax = w * px, ay = h * py;
      var bx = w * (0.25 + 0.1 * Math.cos(t * 0.22)), by = h * (0.8 + 0.08 * Math.sin(t * 0.31));
      var ra = Math.min(w, h * 2.2) * 0.42, rb = ra * 0.7;
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var dxa = (x - ax) / ra, dya = (y - ay) / (ra * 0.6);
          var dxb = (x - bx) / rb, dyb = (y - by) / (rb * 0.6);
          var v = Math.exp(-(dxa * dxa + dya * dya) * 1.6) * 0.75 + Math.exp(-(dxb * dxb + dyb * dyb) * 1.8) * 0.45;
          v += 0.04 * Math.sin(x * 0.05 + t * 0.6) * Math.cos(y * 0.07 - t * 0.4);
          var umbral = (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
          var i = (y * w + x) * 4;
          if (v > umbral) { d[i] = 227; d[i + 1] = 51; d[i + 2] = 59; d[i + 3] = Math.min(255, 90 + v * 140); }
          else { d[i + 3] = 0; }
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    function bucle(ahora) {
      if (visible) cuadro(ahora);
      if (!quieto) requestAnimationFrame(bucle);
    }
    medir();
    window.addEventListener("resize", function () { medir(); if (quieto) cuadro(performance.now()); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(cv);
    }
    requestAnimationFrame(bucle);
  })();

  pintarModo();
  pintarGrilla();
  pintarPedido();
})();
