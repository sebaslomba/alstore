(function () {
  "use strict";
  document.documentElement.classList.add("js");

  var T = window.TIENDA;
  var PRODUCTOS = window.PRODUCTOS;
  var CATEGORIAS = window.CATEGORIAS;
  var CLAVE_PEDIDO = "alstore-pedido";
  var CLAVE_MODO = "alstore-modo";
  var sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  // Pie: números visibles, sucursales con mapa, horario y año
  function numeroLindo(n) { return "+" + n.slice(0, 3) + " " + n.slice(3, 6) + " " + n.slice(6, 9) + " " + n.slice(9); }
  $$("[data-num-general]").forEach(function (el) { el.textContent = numeroLindo(T.whatsapp); });
  $$("[data-num-mayorista]").forEach(function (el) { el.textContent = numeroLindo(T.whatsappMayorista || T.whatsapp); });
  $$("[data-pie-sucursales]").forEach(function (ul) {
    ul.innerHTML = T.sucursales.map(function (s) {
      return '<li><a href="' + esc(s.mapa) + '" target="_blank" rel="noopener">' + esc(s.nombre) + "<small>" + (s.direccion ? esc(s.direccion) : "Ver en el mapa") + "</small></a></li>";
    }).join("");
  });
  $$("[data-pie-horario]").forEach(function (el) {
    el.innerHTML = T.horario.map(function (h) { return esc(h.dias) + ": <b>" + esc(h.horas) + "</b>"; }).join("<br>");
  });
  $$("[data-anio]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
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
  var hayOfertas = PRODUCTOS.some(function (p) { return p.antes && !p.agotado; });
  var cats = [["todo", "Todo"]].concat(hayOfertas ? [["ofertas", "Ofertas"]] : [], Object.keys(CATEGORIAS).map(function (k) { return [k, CATEGORIAS[k]]; }));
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
    var n = 0;
    cont.innerHTML = Object.keys(CATEGORIAS).map(function (k) {
      var de = PRODUCTOS.filter(function (p) { return p.categoria === k; });
      if (!de.length) return "";
      n++;
      var desde = Math.min.apply(null, de.map(function (p) { return p.precio; }));
      var conFoto = de.filter(function (p) { return p.imagen && !p.agotado; });
      var foto = conFoto.length ? '<img src="' + esc(conFoto[0].imagen) + '" alt="" loading="lazy">' : dibujo(k);
      return '<button type="button" class="rubro rubro--' + n + '" data-rubro="' + k + '" data-entra style="--n:' + n + '">' +
        '<span class="rubro__foto">' + foto + "</span>" +
        '<span class="rubro__texto"><strong>' + esc(CATEGORIAS[k]) + "</strong><small>" + de.length + (de.length === 1 ? " modelo" : " modelos") + ", desde " + gs(desde) + "</small></span>" +
        '<svg class="rubro__flecha" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' +
        "</button>";
    }).join("");
    cont.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rubro]");
      if (!b) return;
      if (estado.modo !== "minorista") cambiarModo("minorista");
      elegirCategoria(b.dataset.rubro);
      irACatalogo();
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
      if (estado.categoria === "ofertas") { if (!p.antes) return false; }
      else if (estado.categoria !== "todo" && p.categoria !== estado.categoria) return false;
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
          : p.antes ? '<span class="etiqueta etiqueta--oferta">Oferta</span>'
          : p.nuevo ? '<span class="etiqueta etiqueta--nuevo">Nuevo ingreso</span>' : "");
      var extra = estado.modo === "mayorista" ? "<small>por mayor</small>"
        : p.antes ? "<s>" + gs(p.antes) + "</s>" : "";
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
  function cambiarModo(modo) {
    estado.modo = modo;
    guardar(CLAVE_MODO, estado.modo);
    pintarModo(); pintarGrilla(); pintarPedido();
  }
  $$("[data-modo]").forEach(function (b) {
    b.addEventListener("click", function () {
      var v = b.dataset.modo === "mayorista" ? "mayor" : "tienda";
      if (v !== vista) irAVista(v, "#catalogo"); else cambiarModo(b.dataset.modo);
    });
  });
  // Botones de las secciones que llevan al catálogo con un modo elegido
  $$("[data-ver-modo]").forEach(function (b) {
    b.addEventListener("click", function () {
      elegirCategoria("todo");
      irACatalogo();
    });
  });
  function irACatalogo() {
    var cat = $("#catalogo");
    window.scrollTo({ top: window.scrollY + cat.getBoundingClientRect().top - barra.offsetHeight, behavior: sinMovimiento ? "auto" : "smooth" });
  }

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
    $("[data-ficha-precio]").innerHTML = (p.antes ? "<s>" + gs(p.antes) + "</s> " : "") + gs(p.precio) + " por menor" +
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
    // espera a que termine la carga inicial (js/carga.js), que ya espera a las fuentes
    var carga = window.AL_CARGA || (document.fonts && document.fonts.ready) || Promise.resolve();
    Promise.race([carga, new Promise(function (r) { setTimeout(r, 3000); })]).then(function () {
      requestAnimationFrame(listo);
    });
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

  // Botones que se acercan al mouse
  (function magneticos() {
    var fino = window.matchMedia("(pointer: fine)").matches;
    if (!fino || sinMovimiento) return;

    // Botones magnéticos
    $$(".portada .boton, .barra__pedido, .mayor .boton").forEach(function (b) {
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

  /* ---------- Trama roja: la misma luz pixelada en la portada, el calor y el telón ---------- */
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  // Pinta en un canvas chico una intensidad 0..1 por celda, tramada en rojo.
  function tramar(cv, escala, campo) {
    var ctx = cv.getContext("2d");
    var w, h, img;
    function medir() {
      w = Math.max(1, Math.ceil(cv.clientWidth / escala));
      h = Math.max(1, Math.ceil(cv.clientHeight / escala));
      cv.width = w; cv.height = h;
      img = ctx.createImageData(w, h);
    }
    medir();
    // se vuelve a medir si cambia el tamaño de su sección (por ejemplo, cuando cargan las fotos)
    if ("ResizeObserver" in window) new ResizeObserver(medir).observe(cv); else addEventListener("resize", medir);
    return function pintar(t) {
      var d = img.data;
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var v = campo(x / w, y / h, t, w, h);
          var i = (y * w + x) * 4;
          if (v > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) {
            d[i] = 227; d[i + 1] = 51; d[i + 2] = 59; d[i + 3] = Math.min(255, 90 + v * 160);
          } else d[i + 3] = 0;
        }
      }
      ctx.putImageData(img, 0, 0);
    };
  }
  // Corre una animación solo mientras su elemento está en pantalla
  function mientrasSeVea(el, cuadro) {
    var visible = true, t0 = performance.now();
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(el);
    function bucle(ahora) {
      if (visible && !document.hidden) cuadro((ahora - t0) / 1000);
      if (!sinMovimiento) requestAnimationFrame(bucle);
    }
    requestAnimationFrame(bucle);
  }

  // Portada: dos focos de luz, uno sigue al cursor
  (function fondo() {
    var cv = $("[data-fondo]");
    if (!cv || !cv.getContext) return;
    var px = 0.62, py = 0.4, objX = null, objY = null;
    cv.parentNode.addEventListener("pointermove", function (e) {
      var r = cv.getBoundingClientRect();
      objX = (e.clientX - r.left) / r.width; objY = (e.clientY - r.top) / r.height;
    });
    cv.parentNode.addEventListener("pointerleave", function () { objX = objY = null; });
    var pintar = tramar(cv, 4, function (x, y, t, w, h) {
      var asp = w / h;
      var dxa = (x - px) * asp / 0.55, dya = (y - py) / 0.42;
      var bx = 0.2 + 0.08 * Math.cos(t * 0.22), by = 0.85 + 0.06 * Math.sin(t * 0.31);
      var dxb = (x - bx) * asp / 0.45, dyb = (y - by) / 0.3;
      return Math.exp(-(dxa * dxa + dya * dya) * 1.5) * 0.8 + Math.exp(-(dxb * dxb + dyb * dyb) * 1.8) * 0.45 +
        0.04 * Math.sin(x * w * 0.05 + t * 0.6) * Math.cos(y * h * 0.07 - t * 0.4);
    });
    mientrasSeVea(cv, function (t) {
      px += ((objX === null ? 0.62 + 0.1 * Math.sin(t * 0.35) : objX) - px) * 0.06;
      py += ((objY === null ? 0.4 + 0.1 * Math.cos(t * 0.27) : objY) - py) * 0.06;
      pintar(t);
    });
  })();

  // Lo más candente: calor que sube desde abajo
  (function calor() {
    var cv = $("[data-calor]");
    if (!cv) return;
    var pintar = tramar(cv, 6, function (x, y, t) {
      // lenguas de calor que suben y se mecen
      var lenguas = 0.55 + 0.3 * Math.sin(x * 7 + Math.sin(y * 3 + t * 0.9) * 1.5) * Math.sin(y * 6 - t * 1.6) +
        0.15 * Math.sin(x * 15 - t * 0.7);
      return Math.pow(y, 2.4) * lenguas * 1.2;
    });
    mientrasSeVea(cv, pintar);
  })();

  /* ---------- Telón: trama roja que cubre la pantalla y la destapa en otro lado ----------
     Se usa en "Ver catálogo" (portada -> Ofertas) y al cambiar entre Tienda y Mayoristas.
     alCubrir() corre con la pantalla tapada del todo: ahí se cambia de vista o se salta de sección. */
  var correrTelon = (function telon() {
    var cv = $("[data-telon]");
    var fase = 0, dur = 0, t0 = 0, pintar = null, kTelon = 0, alCubrir = null;
    function cuadro(ahora) {
      var k = Math.min(1, (ahora - t0) / dur);
      pintar(k);
      if (k < 1) return requestAnimationFrame(cuadro);
      if (fase === 1) {
        if (alCubrir) alCubrir();
        fase = 2; dur = 650; t0 = performance.now(); requestAnimationFrame(cuadro);
      } else { fase = 0; cv.classList.remove("activo"); }
    }
    return function (fn) {
      if (sinMovimiento) { fn(); return; }
      if (fase) return;
      alCubrir = fn;
      cv.classList.add("activo");
      if (!pintar) {
        // la trama baja como una cortina y después se va por abajo
        var p0 = tramar(cv, 14, function (x, y) {
          var frente = kTelon * 1.5 - y * 0.5;
          return fase === 1 ? frente : 1 - frente;
        });
        pintar = function (k) { kTelon = k; p0(); };
      }
      fase = 1; dur = 480; t0 = performance.now();
      requestAnimationFrame(cuadro);
    };
  })();
  function saltarA(el) {
    window.scrollTo({ top: el ? window.scrollY + el.getBoundingClientRect().top : 0, behavior: "auto" });
  }
  $$("[data-entrar]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      var destino = document.querySelector(a.getAttribute("href"));
      if (!destino) return;
      e.preventDefault();
      correrTelon(function () { saltarA(destino); });
    });
  });

  /* ---------- Vistas: Tienda y Mayoristas ----------
     Mayoristas es una vista aparte (#mayoristas): se ocultan portada, Ofertas, Candente y Por menor,
     y se ve la sección mayorista con el catálogo en precios por mayor. Se cambia siempre con el telón. */
  var vista = "tienda";
  var tabs = $$("[data-ir-vista]");
  var tituloCatalogo = $("[data-titulo-catalogo]");
  function moverPildora() {
    var activa = tabs.filter(function (t) { return t.dataset.irVista === vista; })[0];
    var nav = activa && activa.parentNode;
    if (!nav || !activa.offsetWidth) return;
    nav.style.setProperty("--pill-w", activa.offsetWidth + "px");
    nav.style.setProperty("--pill-x", activa.offsetLeft + "px");
  }
  function aplicarVista(v) {
    vista = v;
    document.body.classList.toggle("vista-mayor", v === "mayor");
    tabs.forEach(function (t) {
      if (t.dataset.irVista === v) t.setAttribute("aria-current", "page"); else t.removeAttribute("aria-current");
    });
    tituloCatalogo.textContent = v === "mayor" ? "Catálogo por mayor" : "Todo el catálogo";
    // el botón flotante de WhatsApp escribe al número mayorista dentro de la vista mayorista
    $$(".wa-flotante").forEach(function (a) {
      a.href = v === "mayor" ? linkWhatsApp("Hola AL Store, quería consultar por compras por mayor.", true) : linkWhatsApp("");
    });
    document.title = v === "mayor" ? "Mayoristas | AL Store" : "AL Store | Moda masculina en Paraguay";
    var modo = v === "mayor" ? "mayorista" : "minorista";
    if (estado.modo !== modo) cambiarModo(modo);
    moverPildora();
    document.dispatchEvent(new CustomEvent("alstore:vista", { detail: { vista: v } }));
  }
  function vistaDeHash() { return location.hash === "#mayoristas" ? "mayor" : "tienda"; }
  function irA(sel) {
    var el = $(sel);
    if (el) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top, behavior: sinMovimiento ? "auto" : "smooth" });
  }
  // cambia de vista con el telón; "destino" es la sección donde aparecer (si no, arriba de todo)
  function irAVista(v, destino, guardarHistorial) {
    if (v === vista) { if (destino) irA(destino); return; }
    correrTelon(function () {
      aplicarVista(v);
      if (guardarHistorial !== false) history.pushState(null, "", v === "mayor" ? "#mayoristas" : location.pathname + location.search);
      saltarA(destino ? $(destino) : null);
    });
  }
  tabs.forEach(function (t) {
    t.addEventListener("click", function (e) {
      e.preventDefault();
      if (t.dataset.irVista === vista) { window.scrollTo({ top: 0, behavior: sinMovimiento ? "auto" : "smooth" }); return; }
      irAVista(t.dataset.irVista);
    });
  });
  // en la vista mayorista, el logo vuelve a la portada de la tienda
  $(".barra__logo").addEventListener("click", function (e) {
    if (vista !== "mayor") return;
    e.preventDefault();
    irAVista("tienda");
  });
  // atrás / adelante del navegador
  addEventListener("popstate", function () {
    var v = vistaDeHash();
    if (v !== vista) irAVista(v, null, false);
  });
  addEventListener("resize", moverPildora);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moverPildora);

  /* ---------- Tarjetas de las escenas ---------- */
  function descuento(p) { return p.antes ? Math.round((1 - p.precio / p.antes) * 100) : 0; }
  function preciosHTML(p) {
    return '<span class="carta__precios">' + (p.antes ? "<s>" + gs(p.antes) + "</s>" : "") + "<strong>" + gs(p.precio) + "</strong></span>";
  }
  function fotoHTML(p) {
    return '<span class="carta__foto">' + (p.imagen ? '<img src="' + esc(p.imagen) + '" alt="" loading="lazy">' : dibujo(p.categoria)) + "</span>";
  }
  // sello: el círculo rojo girado con el descuento o el puesto
  function selloHTML(texto, extra) {
    return '<span class="sello' + (extra ? " " + extra : "") + '" aria-hidden="true">' + texto + "</span>";
  }
  function leerSello(p, puesto) {
    return puesto ? "Puesto " + puesto + ": " : p.antes ? descuento(p) + "% menos: " : "";
  }
  // Una prenda en una tarjeta: tipo = gigante | chica
  function carta(p, tipo, n, sello, puesto, cinta) {
    return '<li class="pieza pieza--' + tipo + '" data-entra style="--n:' + n + '">' +
      '<button type="button" class="carta carta--' + tipo + '" data-abrir="' + esc(p.id) + '" data-inclinar>' +
      fotoHTML(p) + sello + (cinta ? '<span class="carta__cinta" aria-hidden="true">' + cinta + "</span>" : "") +
      '<span class="carta__info"><span class="sr">' + leerSello(p, puesto) + '</span><span class="carta__nombre">' + esc(p.nombre) + "</span>" + preciosHTML(p) + "</span>" +
      "</button></li>";
  }
  // Dos prendas en una misma tarjeta, que se turnan adelante
  function duo(a, b, n, sellos, titulo, puestos) {
    function una(p, i) {
      return '<button type="button" class="duo__prenda duo__prenda--' + i + '" data-abrir="' + esc(p.id) + '">' +
        fotoHTML(p) + sellos[i] +
        '<span class="carta__info"><span class="sr">' + leerSello(p, puestos && puestos[i]) + '</span><span class="carta__nombre">' + esc(p.nombre) + "</span>" + preciosHTML(p) + "</span></button>";
    }
    return '<li class="pieza pieza--doble" data-entra style="--n:' + n + '">' +
      '<div class="carta carta--doble duo" data-duo data-inclinar>' +
      '<p class="duo__titulo" aria-hidden="true">' + titulo + "</p>" + una(a, 0) + una(b, 1) + "</div></li>";
  }
  // Arma el tablero: 1 gigante, 1 doble y hasta 3 chicas, según cuántas prendas haya
  function tablero(lista, sello, opciones) {
    var html = "", n = 1;
    if (lista[0]) html += carta(lista[0], "gigante", n++, sello(lista[0], 0, "gigante"), opciones.puesto && 1, opciones.cinta);
    var resto = lista.slice(1);
    if (resto.length >= 2) {
      html += duo(resto[0], resto[1], n++, [sello(resto[0], 1), sello(resto[1], 2)], opciones.duo, opciones.puesto && [2, 3]);
      resto = resto.slice(2);
    }
    resto.slice(0, 3).forEach(function (p) {
      var i = lista.indexOf(p);
      html += carta(p, "chica", n++, sello(p, i), opciones.puesto && i + 1);
    });
    return html;
  }
  function abrirDesde(cont) {
    cont.addEventListener("click", function (e) {
      var b = e.target.closest("[data-abrir]");
      if (b) abrirFicha(b.dataset.abrir);
    });
  }

  /* ---------- 01 Ofertas ---------- */
  (function ofertas() {
    var cont = $("[data-ofertas]");
    var lista = PRODUCTOS.filter(function (p) { return p.antes && !p.agotado; })
      .sort(function (a, b) { return descuento(b) - descuento(a); });
    if (!lista.length) { cont.closest("section").hidden = true; return; }
    cont.setAttribute("role", "list");
    cont.innerHTML = tablero(lista, function (p, i, tipo) {
      return selloHTML("−" + descuento(p) + "%", tipo === "gigante" ? "sello--gigante" : "");
    }, { duo: "Dúo en oferta", cinta: "La más rebajada" });
    $$(".pieza", cont).forEach(function (li) { li.setAttribute("role", "listitem"); });
    abrirDesde(cont);
    var mas = $("[data-ver-ofertas]");
    var mostradas = $$("[data-abrir]", cont).length;
    if (lista.length > mostradas) mas.firstChild.textContent = "Ver las " + lista.length + " ofertas ";
    mas.addEventListener("click", function () {
      if (estado.modo !== "minorista") cambiarModo("minorista");
      elegirCategoria("ofertas");
      irACatalogo();
    });
    // cinta que corre abajo con los descuentos
    var txt = lista.map(function (p) { return esc(p.nombre) + " <b>−" + descuento(p) + "%</b>"; }).join(" <i>✦</i> ") + " <i>✦</i> ";
    $("[data-cinta-ofertas]").innerHTML = "<span>" + txt + "</span><span>" + txt + "</span>";
  })();

  /* ---------- 02 Lo más candente ---------- */
  (function candente() {
    var cont = $("[data-candente]");
    var lista = PRODUCTOS.filter(function (p) { return p.candente && p.imagen; })
      .sort(function (a, b) { return a.candente - b.candente; }).slice(0, 6);
    if (!lista.length) { cont.closest("section").hidden = true; return; }
    cont.innerHTML = tablero(lista, function (p, i, tipo) {
      return selloHTML((tipo === "gigante" ? "#" : "") + (i + 1), "sello--puesto" + (tipo === "gigante" ? " sello--gigante" : ""));
    }, { duo: "Los que siguen", cinta: "El más vendido", puesto: true });
    abrirDesde(cont);
  })();

  /* ---------- 03 Por mayor: ejemplo de precios y pila de seis prendas ---------- */
  (function mayor() {
    $$("[data-minimo]").forEach(function (el) { el.textContent = T.mayoristaMinimo; });
    var ej = PRODUCTOS.filter(function (p) { return !p.agotado && p.imagen; }).slice(0, 3);
    $("[data-ejemplo]").innerHTML = ej.map(function (p) {
      return "<div><dt>" + esc(p.nombre) + "</dt><dd><s>" + gs(p.precio) + "</s> " + gs(p.precioMayorista) + "</dd></div>";
    }).join("");
    // fotos variadas: una por categoría
    var vistas = {}, fotos = [];
    PRODUCTOS.forEach(function (p) {
      if (p.imagen && !p.agotado && !vistas[p.categoria]) { vistas[p.categoria] = 1; fotos.push(p.imagen); }
    });
    PRODUCTOS.forEach(function (p) { if (p.imagen && !p.agotado && fotos.indexOf(p.imagen) < 0) fotos.push(p.imagen); });
    fotos = fotos.slice(0, Math.min(8, T.mayoristaMinimo));
    var n = fotos.length;
    // cada prenda entra desde otro lado (arriba o abajo, sin pasar por encima del texto)
    $("[data-pila-mayor]").innerHTML = fotos.map(function (f, i) {
      var lado = i % 2 ? 1 : -1;
      return '<img src="' + esc(f) + '" alt="" loading="lazy" style="--i:' + i + ";--ox:" + (25 + (i * 37) % 25) + "vw;--oy:" +
        lado * (60 + (i * 23) % 30) + "vh;--or:" + lado * (18 + (i * 29) % 25) + "deg;--r:" + ((i - (n - 1) / 2) * 3.2).toFixed(1) + 'deg">';
    }).join("");
    var sec = $(".mayor"), cuenta = $("[data-cuenta]"), reloj = null;
    function llenar() {
      clearInterval(reloj);
      var k = 0;
      cuenta.textContent = 0;
      sec.classList.add("mayor--cae");
      setTimeout(function () {
        reloj = setInterval(function () {
          cuenta.textContent = ++k;
          if (k >= n) { clearInterval(reloj); sec.classList.add("mayor--completa"); }
        }, 260);
      }, 380);
    }
    function vaciar() {
      clearInterval(reloj);
      sec.classList.remove("mayor--cae", "mayor--completa");
      cuenta.textContent = 0;
    }
    if (sinMovimiento) { cuenta.textContent = n; sec.classList.add("mayor--cae", "mayor--completa"); return; }
    document.addEventListener("alstore:pantalla", function (e) {
      if (e.detail.id !== "por-mayor") return;
      if (e.detail.activa) llenar(); else vaciar();
    });
  })();

  /* ---------- Escenas: cada sección es una pantalla; avisan cuando entran y salen ---------- */
  (function escenas() {
    var secs = $$("[data-pantalla]");
    var portada = $(".portada");
    function avisar(sec, activa) {
      if (sec.classList.contains("pantalla--activa") === activa) return;
      sec.classList.toggle("pantalla--activa", activa);
      document.dispatchEvent(new CustomEvent("alstore:pantalla", { detail: { id: sec.id, activa: activa } }));
    }
    if (!("IntersectionObserver" in window)) { secs.forEach(function (s) { avisar(s, true); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        // entra cuando ocupa más de la mitad de la pantalla; se apaga recién cuando se fue del todo
        var lleno = e.intersectionRect.height / Math.min(innerHeight, e.boundingClientRect.height || innerHeight);
        if (lleno >= 0.55) avisar(e.target, true);
        else if (!e.isIntersecting) avisar(e.target, false);
      });
    }, { threshold: [0, 0.2, 0.4, 0.55, 0.7, 0.9, 1] });
    secs.forEach(function (s) { io.observe(s); });

    var pendiente = false;
    function cuadro() {
      pendiente = false;
      document.body.classList.toggle("en-portada", window.scrollY < portada.offsetHeight - 80);
    }
    addEventListener("scroll", function () { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } }, { passive: true });
    cuadro();
  })();

  /* ---------- Movimiento de las tarjetas ---------- */
  (function movimiento() {
    // Dúos: las dos prendas se turnan adelante mientras la escena está en pantalla
    var duos = $$("[data-duo]");
    if (!sinMovimiento) {
      setInterval(function () {
        duos.forEach(function (d) {
          if (d.matches(":hover") || !d.closest(".pantalla--activa") || document.hidden) return;
          d.classList.toggle("duo--vuelta");
        });
      }, 3400);
    }
    // En PC las tarjetas se inclinan hacia el mouse
    if (sinMovimiento || !window.matchMedia("(pointer: fine)").matches) return;
    $$("[data-inclinar]").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        c.style.setProperty("--ry", (x * 7).toFixed(2) + "deg");
        c.style.setProperty("--rx", (-y * 7).toFixed(2) + "deg");
        c.style.setProperty("--mx", ((x + 0.5) * 100).toFixed(1) + "%");
        c.style.setProperty("--my", ((y + 0.5) * 100).toFixed(1) + "%");
      });
      c.addEventListener("pointerleave", function () {
        c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg");
      });
    });
  })();

  // Las fichas de "Cómo comprar" se destapan al entrar en pantalla
  (function destapar() {
    var els = $$(".como__pasos li");
    if (!("IntersectionObserver" in window) || sinMovimiento) { els.forEach(function (el) { el.classList.add("visible"); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -12% 0px" });
    els.forEach(function (el) { io.observe(el); });
  })();

  aplicarVista(vistaDeHash());
  if (vista === "mayor") saltarA(null);
  pintarModo();
  pintarGrilla();
  pintarPedido();
})();
