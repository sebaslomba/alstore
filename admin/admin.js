/* Panel de AL Store: inicio, pedidos, prendas, ofertas, caja y ajustes. */
(function () {
  "use strict";

  var POCO_STOCK = 2; // a partir de cuántas unidades por talle se avisa "poco stock"
  var ESTADOS = [
    ["nuevo", "Nuevo"],
    ["confirmado", "Confirmado"],
    ["pagado", "Pagado"],
    ["enviado", "Enviado"],
    ["entregado", "Entregado"],
    ["cancelado", "Cancelado"],
  ];
  var NOMBRE_ESTADO = Object.fromEntries(ESTADOS);
  // El paso siguiente de cada estado, con el texto del botón principal.
  var SIGUIENTE = {
    nuevo: ["confirmado", "Confirmar pedido"],
    confirmado: ["pagado", "Marcar como pagado"],
    pagado: ["enviado", "Marcar como enviado"],
    enviado: ["entregado", "Marcar como entregado"],
  };

  var catalogo = null; // { productos, categorias, ajustes }
  var etag = null;
  var pedidos = [];
  var filtroStock = "todos";
  var filtroCategoria = "todas";
  var filtroEstado = "activos";
  var abierto = {}; // pedidos desplegados

  /* ---------- Utilidades ---------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function miles(n) { return Math.round(n || 0).toLocaleString("es-PY").replace(/,/g, "."); }
  function gs(n) { return "Gs. " + miles(n); }
  function numero(s) { return Number(String(s || "").replace(/\D/g, "")) || 0; }
  function normal(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  function url(ruta) { return ruta && ruta.indexOf("img/") === 0 ? "/" + ruta : ruta; }
  function descuento(p) { return p.antes ? Math.round((1 - p.precio / p.antes) * 100) : 0; }
  function porId(id) { return catalogo && catalogo.productos.find(function (x) { return x.id === id; }); }
  function icono() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3 4 5.5 5.5 10 7 9.5V20h10V9.5l1.5.5L20 5.5 16 3a4 4 0 0 1-8 0Z"/></svg>';
  }
  function foto(p) { return p && p.imagen ? '<img src="' + esc(url(p.imagen)) + '" alt="" loading="lazy">' : icono(); }

  function cuando(iso) {
    var d = new Date(iso);
    var min = Math.round((Date.now() - d) / 60000);
    if (min < 1) return "recién";
    if (min < 60) return "hace " + min + " min";
    var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    var hora = d.toLocaleTimeString("es-PY", { hour: "2-digit", minute: "2-digit" });
    if (d >= hoy) return "hoy " + hora;
    if (d >= hoy - 864e5) return "ayer " + hora;
    return d.toLocaleDateString("es-PY", { day: "numeric", month: "short" });
  }

  var tAviso;
  function avisar(texto, esError) {
    var a = $("[data-aviso]");
    a.textContent = texto;
    a.classList.toggle("aviso--error", !!esError);
    a.classList.add("visible");
    clearTimeout(tAviso);
    tAviso = setTimeout(function () { a.classList.remove("visible"); }, esError ? 5000 : 2600);
  }

  function api(ruta, opciones) {
    opciones = opciones || {};
    var init = { method: opciones.method || "GET", headers: {}, credentials: "same-origin" };
    if (opciones.json !== undefined) {
      init.headers["content-type"] = "application/json";
      init.body = JSON.stringify(opciones.json);
    } else if (opciones.body) {
      init.headers["content-type"] = opciones.tipo;
      init.body = opciones.body;
    }
    return fetch(ruta, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (datos) {
        if (r.status === 401 && ruta !== "/api/login") mostrar("login");
        if (!r.ok) {
          var e = new Error(datos.error || "No se pudo conectar. Revisá internet y probá de nuevo.");
          e.estado = r.status;
          throw e;
        }
        return datos;
      });
    });
  }

  // Botones que confirman con un segundo toque, sin ventanas emergentes.
  function confirmarConToque(b, texto) {
    if (b.dataset.confirmar === "1") return true;
    b.dataset.confirmar = "1";
    b.dataset.textoOriginal = b.textContent;
    b.textContent = texto;
    setTimeout(function () {
      if (b.dataset.confirmar === "1") { b.dataset.confirmar = ""; b.textContent = b.dataset.textoOriginal; }
    }, 4000);
    return false;
  }

  /* ---------- Entrada ---------- */
  function mostrar(vista) {
    $$("[data-vista]").forEach(function (v) { v.hidden = v.dataset.vista !== vista; });
    if (vista === "login") setTimeout(function () { $("[data-form-login] input").focus(); }, 50);
  }

  $("[data-form-login]").addEventListener("submit", function (e) {
    e.preventDefault();
    var boton = $("button", e.target);
    boton.disabled = true;
    $("[data-login-error]").textContent = "";
    api("/api/login", { method: "POST", json: { clave: e.target.clave.value } })
      .then(function () { e.target.reset(); iniciar(); })
      .catch(function (err) { $("[data-login-error]").textContent = err.message; })
      .then(function () { boton.disabled = false; });
  });

  $("[data-salir]").addEventListener("click", function () {
    api("/api/login", { method: "DELETE" }).then(function () { mostrar("login"); });
  });

  function iniciar() {
    mostrar("app");
    ir(location.hash.slice(1) || "inicio", true);
    // Primero el catálogo (la primera vez carga la maqueta), después pedidos y caja.
    cargarCatalogo().then(function () { cargarPedidos(); cargarMovimientos(); });
  }

  /* ---------- Navegación ---------- */
  function ir(seccion, sinCargar) {
    if (!$('[data-seccion="' + seccion + '"]')) seccion = "inicio";
    $$(".menu [data-ir]").forEach(function (b) {
      if (b.dataset.ir === seccion) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    $$("[data-seccion]").forEach(function (s) { s.hidden = s.dataset.seccion !== seccion; });
    history.replaceState(null, "", "#" + seccion);
    window.scrollTo(0, 0);
    if (sinCargar) return;
    if (seccion === "pedidos" || seccion === "inicio") cargarPedidos();
    if (seccion === "finanzas") { cargarPedidos(); cargarMovimientos(); }
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ir]");
    if (b) { ir(b.dataset.ir); return; }
    var f = e.target.closest("[data-ir-filtro]");
    if (f) {
      filtroStock = f.dataset.irFiltro;
      $("[data-filtro-stock]").value = filtroStock;
      ir("productos");
      pintarProductos();
      return;
    }
    var a = e.target.closest("[data-accion]");
    if (!a) return;
    var accion = a.dataset.accion;
    if (accion === "nueva-prenda") abrirEditor(null);
    else if (accion === "prenda-en-oferta") abrirEditor(null, { oferta: true });
    else if (accion === "nueva-oferta") abrirSelectorOferta();
    else if (accion === "nuevo-gasto") $("[data-nuevo-movimiento]").click();
  });

  /* ---------- Catálogo ---------- */
  function cargarCatalogo() {
    return api("/api/admin/catalogo").then(function (r) {
      catalogo = r.catalogo;
      etag = r.etag;
      pintarTodo();
    }).catch(function (err) { if (err.estado !== 401) avisar(err.message, true); });
  }

  // Guarda el catálogo entero. Si otro guardó antes, recarga y avisa.
  function guardarCatalogo(nuevo, mensaje) {
    return api("/api/admin/catalogo", { method: "PUT", json: { catalogo: nuevo, etag: etag } }).then(function (r) {
      catalogo = r.catalogo;
      etag = r.etag;
      pintarTodo();
      if (mensaje) avisar(mensaje);
      return true;
    }).catch(function (err) {
      if (err.estado === 409) cargarCatalogo();
      throw err;
    });
  }

  function pintarTodo() {
    var hay = !!catalogo;
    $("[data-sin-catalogo]").hidden = hay;
    $("[data-filtros-productos]").hidden = !hay;
    $("[data-nuevo-producto]").hidden = !hay;
    if (!hay) {
      $("[data-lista-productos]").innerHTML = "";
      $("[data-resumen-productos]").textContent = "";
      return;
    }
    pintarProductos();
    pintarOfertas();
    pintarAjustes();
    pintarInicio();
  }

  function totalStock(p) {
    if (!p.stock) return null;
    return p.talles.reduce(function (s, t) { return s + (p.stock[t] || 0); }, 0);
  }
  function estaAgotado(p) { return !!p.stock && totalStock(p) === 0; }
  function tienePoco(p) {
    return !!p.stock && !estaAgotado(p) && p.talles.some(function (t) { return (p.stock[t] || 0) <= POCO_STOCK; });
  }

  /* ---------- Inicio ---------- */
  function pintarInicio() {
    var hoy = new Date();
    $("[data-fecha-hoy]").textContent = hoy.toLocaleDateString("es-PY", { weekday: "long", day: "numeric", month: "long" });
    var nuevos = pedidos.filter(function (p) { return p.estado === "nuevo"; });
    var porCobrar = pedidos.filter(function (p) { return p.estado === "confirmado"; });
    var inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    var mes = fechaLocal(inicioMes);
    var web = pedidos.filter(function (p) { return new Date(p.fecha) >= inicioMes && VENTA.indexOf(p.estado) !== -1; });
    var local = (typeof movimientos !== "undefined" ? movimientos : []).filter(function (m) { return m.tipo === "ingreso" && m.fecha >= mes; });
    var vendido = web.reduce(function (s, p) { return s + p.total; }, 0) + local.reduce(function (s, m) { return s + m.monto; }, 0);
    var poco = catalogo ? catalogo.productos.filter(function (p) { return tienePoco(p) || estaAgotado(p); }) : [];

    $("[data-tiles]").innerHTML =
      '<button class="tile' + (nuevos.length ? " tile--alerta" : "") + '" data-ir="pedidos"><i>→</i><span>Pedidos nuevos</span><b>' + nuevos.length + "</b><small>" +
        (nuevos.length ? "Esperan que los confirmes" : "Todo respondido") + "</small></button>" +
      '<button class="tile' + (porCobrar.length ? " tile--aviso" : "") + '" data-ir="pedidos"><i>→</i><span>Por cobrar</span><b>' + abreviar(porCobrar.reduce(function (s, p) { return s + p.total; }, 0)) + "</b><small>" +
        porCobrar.length + (porCobrar.length === 1 ? " pedido confirmado" : " pedidos confirmados") + "</small></button>" +
      '<button class="tile" data-ir="finanzas"><i>→</i><span>Vendido este mes</span><b>' + abreviar(vendido) + "</b><small>Web y locales juntos</small></button>" +
      '<button class="tile' + (poco.length ? " tile--aviso" : "") + '" data-ir-filtro="poco"><i>→</i><span>Prendas por acabarse</span><b>' + poco.length + "</b><small>" +
        (poco.length ? "Revisá si hay que reponer" : "Stock al día") + "</small></button>";

    $("[data-ultimos-pedidos]").innerHTML = pedidos.slice(0, 5).map(function (p) {
      var primera = porId(p.items[0] && p.items[0].id);
      return '<li><button data-ver-pedido="' + esc(p.codigo) + '"><div class="miniatura">' + foto(primera) + "</div>" +
        "<div><strong>" + esc(p.cliente.nombre) + "</strong><small>" + esc(p.codigo) + " · " + cuando(p.fecha) + "</small></div>" +
        '<em><span class="estado estado--' + p.estado + '">' + NOMBRE_ESTADO[p.estado] + "</span><br>" + gs(p.total) + "</em></button></li>";
    }).join("") || '<li class="vacio">Todavía no entraron pedidos desde la web.</li>';

    $("[data-se-acaban]").innerHTML = poco.slice(0, 5).map(function (p) {
      var bajos = p.talles.filter(function (t) { return (p.stock[t] || 0) <= POCO_STOCK; })
        .map(function (t) { return t + ": " + (p.stock[t] || 0); }).join(" · ");
      return '<li><button data-editar="' + esc(p.id) + '"><div class="miniatura">' + foto(p) + "</div>" +
        "<div><strong>" + esc(p.nombre) + "</strong><small>" + esc(bajos) + "</small></div>" +
        "<em>" + (estaAgotado(p) ? '<span class="estado estado--nuevo">Agotada</span>' : "Reponer") + "</em></button></li>";
    }).join("") || '<li class="vacio">No hay prendas por acabarse.</li>';
  }
  $("[data-ultimos-pedidos]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-ver-pedido]");
    if (b) verPedido(b.dataset.verPedido);
  });
  $("[data-se-acaban]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-editar]");
    if (b) abrirEditor(b.dataset.editar);
  });
  function verPedido(codigo) {
    abierto[codigo] = true;
    filtroEstado = "todos";
    $("[data-buscar-pedido]").value = codigo;
    ir("pedidos");
    pintarPedidos();
  }

  /* ---------- Prendas ---------- */
  function pintarProductos() {
    var ps = catalogo.productos;
    var agotados = ps.filter(estaAgotado).length;
    var poco = ps.filter(tienePoco).length;
    var unidades = ps.reduce(function (s, p) { return s + (totalStock(p) || 0); }, 0);
    $("[data-resumen-productos]").innerHTML = "Tenés <b>" + ps.length + " prendas</b> y <b>" + miles(unidades) + " unidades</b> en stock" +
      (poco ? ", <b>" + poco + "</b> con poco stock" : "") + (agotados ? " y <b>" + agotados + "</b> agotadas" : "") +
      ". Tocá una prenda para cambiarle la foto, el precio o el stock.";

    var cats = [["todas", "Todas"]].concat(Object.keys(catalogo.categorias).map(function (k) { return [k, catalogo.categorias[k]]; }));
    if (!catalogo.categorias[filtroCategoria]) filtroCategoria = "todas";
    $("[data-filtro-categoria]").innerHTML = cats.map(function (c) {
      var n = c[0] === "todas" ? ps.length : ps.filter(function (p) { return p.categoria === c[0]; }).length;
      return '<button aria-pressed="' + (filtroCategoria === c[0]) + '" data-valor="' + esc(c[0]) + '">' + esc(c[1]) + "<small>" + n + "</small></button>";
    }).join("");

    var q = normal($("[data-buscar-producto]").value);
    var lista = ps.filter(function (p) {
      if (filtroCategoria !== "todas" && p.categoria !== filtroCategoria) return false;
      if (filtroStock === "poco" && !tienePoco(p)) return false;
      if (filtroStock === "agotados" && !estaAgotado(p)) return false;
      if (filtroStock === "ocultos" && p.visible !== false) return false;
      return !q || normal(p.nombre + " " + p.id + " " + p.colores.join(" ")).indexOf(q) !== -1;
    });

    $("[data-lista-productos]").innerHTML = lista.map(tarjetaPrenda).join("");
    $("[data-nada-productos]").hidden = lista.length > 0;
  }

  function tarjetaPrenda(p) {
    var stock = p.stock
      ? p.talles.map(function (t) {
          var n = p.stock[t] || 0;
          return '<span class="' + (n === 0 ? "cero" : n <= POCO_STOCK ? "poco" : "") + '">' + esc(t) + " <b>" + n + "</b></span>";
        }).join("")
      : '<span class="libre">' + esc(p.talles.join(" · ")) + "</span>";
    var marcas = (p.visible === false ? '<span class="marca marca--oculta">Oculta</span>' : "") +
      (estaAgotado(p) ? '<span class="marca marca--agotado">Agotada</span>' : p.nuevo ? '<span class="marca marca--nuevo">Nuevo</span>' : "");
    var precio = p.antes
      ? "<s>" + gs(p.antes) + "</s><b>" + gs(p.precio) + "</b>"
      : "<b>" + gs(p.precio) + "</b>";
    return '<li class="prenda' + (p.visible === false ? " prenda--oculta" : "") + '" data-editar="' + esc(p.id) + '" tabindex="0" role="button" aria-label="Editar ' + esc(p.nombre) + '">' +
      '<div class="prenda__foto">' + foto(p) + '<div class="prenda__marcas">' + marcas + "</div>" +
      (p.antes ? '<span class="sello">−' + descuento(p) + "%</span>" : "") + "</div>" +
      '<div class="prenda__datos"><div class="prenda__nombre">' + esc(p.nombre) + "</div>" +
      '<div class="prenda__precio">' + precio + "<small>" + gs(p.precioMayorista) + " por mayor</small></div>" +
      '<div class="stock">' + stock + "</div></div></li>";
  }

  $("[data-buscar-producto]").addEventListener("input", pintarProductos);
  $("[data-filtro-stock]").addEventListener("change", function (e) { filtroStock = e.target.value; pintarProductos(); });
  $("[data-filtro-categoria]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-valor]");
    if (b) { filtroCategoria = b.dataset.valor; pintarProductos(); }
  });
  $("[data-lista-productos]").addEventListener("click", function (e) {
    var li = e.target.closest("[data-editar]");
    if (li) abrirEditor(li.dataset.editar);
  });
  $("[data-lista-productos]").addEventListener("keydown", function (e) {
    var li = e.target.closest("[data-editar]");
    if (li && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); abrirEditor(li.dataset.editar); }
  });

  // Primera carga manual (por si el servidor arrancó sin maqueta): trae las prendas de js/productos.js.
  $("[data-importar]").addEventListener("click", function () {
    var b = this;
    b.disabled = true;
    var s = document.createElement("script");
    s.src = "/js/productos.js?" + Date.now();
    s.onload = function () {
      var productos = (window.PRODUCTOS || []).map(function (p) {
        var stock = {};
        p.talles.forEach(function (t, i) { stock[t] = p.agotado ? 0 : [4, 8, 10, 6, 3, 2][i % 6]; });
        return {
          id: p.id, nombre: p.nombre, categoria: p.categoria, precio: p.precio, precioMayorista: p.precioMayorista,
          talles: p.talles, colores: p.colores, stock: stock, imagen: p.imagen || "", nuevo: !!p.nuevo, visible: true,
          antes: p.antes || 0, candente: p.candente || 0, costo: Math.round((p.precioMayorista * 0.62) / 1000) * 1000,
        };
      });
      guardarCatalogo({ productos: productos, categorias: window.CATEGORIAS || {}, ajustes: { mayoristaMinimo: 6, ofertasActivas: true } },
        "Listo: " + productos.length + " prendas cargadas.")
        .catch(function (err) { avisar(err.message, true); })
        .then(function () { b.disabled = false; });
    };
    s.onerror = function () { b.disabled = false; avisar("No se pudo leer el catálogo de la web.", true); };
    document.head.appendChild(s);
  });

  /* ---------- Editor de prenda ---------- */
  var editor = $("[data-editor]");
  var formP = $("[data-form-producto]");
  var borrador = null;
  var idOriginal = null;

  function codigoSugerido(cat) {
    var pref = normal(cat).replace(/[^a-z]/g, "").slice(0, 3).toUpperCase() || "PRD";
    var max = 0;
    catalogo.productos.forEach(function (p) {
      var m = p.id.match(new RegExp("^" + pref + "-(\\d+)$"));
      if (m) max = Math.max(max, Number(m[1]));
    });
    return pref + "-" + String(max + 1).padStart(3, "0");
  }

  function abrirEditor(id, opciones) {
    if (!catalogo) return;
    opciones = opciones || {};
    var p = id && porId(id);
    var primera = Object.keys(catalogo.categorias)[0];
    idOriginal = p ? p.id : null;
    borrador = p ? copia(p) : {
      id: codigoSugerido(primera), nombre: "", categoria: primera, precio: 0, precioMayorista: 0,
      talles: [], colores: [], stock: {}, imagen: "", descripcion: "", nuevo: true, visible: true,
    };
    var $eliminar = $("[data-eliminar]");
    $eliminar.hidden = !p;
    $eliminar.dataset.confirmar = "";
    $eliminar.textContent = "Eliminar";
    $("[data-editor-titulo]").textContent = p ? "Editar prenda" : opciones.oferta ? "Prenda nueva en oferta" : "Prenda nueva";
    $("[data-editor-categorias]").innerHTML = Object.keys(catalogo.categorias).map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(catalogo.categorias[k]) + "</option>";
    }).join("");
    var enOferta = !!borrador.antes || !!opciones.oferta;
    formP.nombre.value = borrador.nombre;
    formP.id.value = borrador.id;
    formP.categoria.value = borrador.categoria;
    // En el formulario, "precio por menor" es siempre el precio normal; el de oferta va aparte.
    formP.precio.value = borrador.antes ? miles(borrador.antes) : borrador.precio ? miles(borrador.precio) : "";
    formP.precioOferta.value = borrador.antes ? miles(borrador.precio) : "";
    formP.precioMayorista.value = borrador.precioMayorista ? miles(borrador.precioMayorista) : "";
    formP.costo.value = borrador.costo ? miles(borrador.costo) : "";
    formP.candente.value = borrador.candente || "";
    formP.descripcion.value = borrador.descripcion || "";
    formP.nuevo.checked = !!borrador.nuevo;
    formP.visible.checked = borrador.visible !== false;
    formP.controlStock.checked = !!borrador.stock;
    $("[data-en-oferta]").checked = enOferta;
    $("[data-campos-oferta]").hidden = !enOferta;
    $(".mas-opciones").open = !!(borrador.costo || borrador.candente) && false;
    $("[data-editor-error]").textContent = "";
    pintarFoto();
    pintarTalles();
    pintarColores();
    editor.showModal();
    $(".hoja__cuerpo", editor).scrollTop = 0;
    if (!p) setTimeout(function () { formP.nombre.focus(); }, 60);
  }
  $("[data-nuevo-producto]").addEventListener("click", function () { abrirEditor(null); });
  $$("[data-cerrar-editor]").forEach(function (b) { b.addEventListener("click", function () { editor.close(); }); });
  editor.addEventListener("click", function (e) { if (e.target === editor) editor.close(); });

  formP.categoria.addEventListener("change", function () {
    if (!idOriginal && /^[A-Z]{1,3}-\d{3}$/.test(formP.id.value)) formP.id.value = codigoSugerido(formP.categoria.value);
  });
  $("[data-en-oferta]").addEventListener("change", function () {
    $("[data-campos-oferta]").hidden = !this.checked;
    if (this.checked) setTimeout(function () { formP.precioOferta.focus(); }, 30);
  });

  // Precios con puntos de miles mientras se tipea (en todos los formularios).
  document.addEventListener("input", function (e) {
    if (!e.target.matches("[data-gs]")) return;
    var n = numero(e.target.value);
    e.target.value = n ? miles(n) : "";
  });
  // Botones de descuento rápido: calculan el precio de oferta sobre el precio normal.
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-desc]");
    if (!b) return;
    var form = b.closest("form");
    var base = form === formP ? numero(formP.precio.value) : (ofertaElegida ? (ofertaElegida.antes || ofertaElegida.precio) : 0);
    if (!base) return;
    form.precioOferta.value = miles(Math.round((base * (100 - Number(b.dataset.desc))) / 100 / 1000) * 1000);
    form.precioOferta.dispatchEvent(new Event("input", { bubbles: true }));
  });

  function pintarFoto() {
    var v = $("[data-foto-vista]");
    v.classList.remove("foto--cargando");
    v.innerHTML = borrador.imagen ? '<img src="' + esc(url(borrador.imagen)) + '" alt="">' : "Sin foto.<br>Subí una vertical, de frente.";
    $("[data-foto-texto]").textContent = borrador.imagen ? "Cambiar foto" : "Subir foto";
    $("[data-quitar-foto]").hidden = !borrador.imagen;
  }
  $("[data-quitar-foto]").addEventListener("click", function () { borrador.imagen = ""; pintarFoto(); });

  // Achica la foto en el navegador (máx. 1400 px, JPG) para que suba rápido aun con datos móviles.
  function achicar(archivo) {
    return new Promise(function (ok, mal) {
      var img = new Image();
      img.onload = function () {
        var escala = Math.min(1, 1400 / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * escala);
        c.height = Math.round(img.height * escala);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        c.toBlob(function (b) { b ? ok(b) : mal(new Error("No se pudo procesar la foto.")); }, "image/jpeg", 0.85);
      };
      img.onerror = function () { mal(new Error("Ese archivo no parece una foto.")); };
      img.src = URL.createObjectURL(archivo);
    });
  }
  $("[data-foto-archivo]").addEventListener("change", function (e) {
    var archivo = e.target.files[0];
    e.target.value = "";
    if (!archivo) return;
    var v = $("[data-foto-vista]");
    v.classList.add("foto--cargando");
    v.textContent = "Subiendo…";
    achicar(archivo)
      .then(function (b) { return api("/api/admin/foto", { method: "POST", body: b, tipo: "image/jpeg" }); })
      .then(function (r) { borrador.imagen = r.imagen; pintarFoto(); })
      .catch(function (err) { pintarFoto(); $("[data-editor-error]").textContent = err.message; });
  });

  // Talles y stock
  function pintarTalles() {
    var controla = formP.controlStock.checked;
    $("[data-talles]").innerHTML = borrador.talles.map(function (t, i) {
      var n = borrador.stock ? borrador.stock[t] || 0 : 0;
      return '<li class="talle' + (controla && n === 0 ? " talle--cero" : "") + '"><span class="talle__nombre">' + esc(t) + "</span>" +
        (controla ? '<span class="talle__control"><button type="button" data-mas="-1" data-i="' + i + '" aria-label="Uno menos de ' + esc(t) + '">−</button>' +
          '<input type="number" min="0" max="9999" inputmode="numeric" value="' + n + '" data-cant="' + i + '" aria-label="Stock talle ' + esc(t) + '">' +
          '<button type="button" data-mas="1" data-i="' + i + '" aria-label="Uno más de ' + esc(t) + '">+</button></span>' : "") +
        '<button type="button" class="talle__quitar" data-quitar-talle="' + i + '" aria-label="Quitar talle ' + esc(t) + '">×</button></li>';
    }).join("");
  }
  formP.controlStock.addEventListener("change", function () {
    if (this.checked && !borrador.stock) borrador.stock = {};
    pintarTalles();
  });
  $("[data-talles]").addEventListener("click", function (e) {
    var mas = e.target.closest("[data-mas]");
    var quitar = e.target.closest("[data-quitar-talle]");
    if (mas) {
      var t = borrador.talles[Number(mas.dataset.i)];
      borrador.stock[t] = Math.max(0, (borrador.stock[t] || 0) + Number(mas.dataset.mas));
      pintarTalles();
      $('[data-mas="' + mas.dataset.mas + '"][data-i="' + mas.dataset.i + '"]').focus();
    } else if (quitar) {
      var talle = borrador.talles.splice(Number(quitar.dataset.quitarTalle), 1)[0];
      if (borrador.stock) delete borrador.stock[talle];
      pintarTalles();
    }
  });
  $("[data-talles]").addEventListener("input", function (e) {
    var i = e.target.dataset.cant;
    if (i === undefined) return;
    borrador.stock[borrador.talles[Number(i)]] = Math.max(0, Math.round(Number(e.target.value) || 0));
    e.target.closest(".talle").classList.toggle("talle--cero", !(Number(e.target.value) > 0));
  });
  function agregarTalles(lista) {
    lista.forEach(function (t) {
      t = t.trim().toUpperCase().replace("ÚNICO", "Único");
      if (t && borrador.talles.indexOf(t) === -1) {
        borrador.talles.push(t);
        if (borrador.stock && !(t in borrador.stock)) borrador.stock[t] = 0;
      }
    });
    pintarTalles();
  }
  $("[data-agregar-talle]").addEventListener("click", function () {
    var i = $("[data-nuevo-talle]");
    agregarTalles(i.value.split(","));
    i.value = "";
    i.focus();
  });
  $("[data-nuevo-talle]").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); $("[data-agregar-talle]").click(); }
  });
  $$("[data-atajo]").forEach(function (b) {
    b.addEventListener("click", function () { agregarTalles(b.dataset.atajo.split(",")); });
  });

  // Colores
  function pintarColores() {
    $("[data-colores]").innerHTML = borrador.colores.map(function (c, i) {
      return "<li>" + esc(c) + '<button type="button" data-quitar-color="' + i + '" aria-label="Quitar ' + esc(c) + '">×</button></li>';
    }).join("");
  }
  $("[data-colores]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-quitar-color]");
    if (b) { borrador.colores.splice(Number(b.dataset.quitarColor), 1); pintarColores(); }
  });
  function agregarColor() {
    var i = $("[data-nuevo-color]");
    i.value.split(",").forEach(function (c) {
      c = c.trim();
      if (c) c = c.charAt(0).toUpperCase() + c.slice(1);
      if (c && borrador.colores.indexOf(c) === -1) borrador.colores.push(c);
    });
    i.value = "";
    pintarColores();
  }
  $("[data-agregar-color]").addEventListener("click", function () { agregarColor(); $("[data-nuevo-color]").focus(); });
  $("[data-nuevo-color]").addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); agregarColor(); }
  });

  // Guardar
  formP.addEventListener("submit", function (e) {
    e.preventDefault();
    if ($("[data-nuevo-talle]").value.trim()) agregarTalles($("[data-nuevo-talle]").value.split(","));
    $("[data-nuevo-talle]").value = "";
    if ($("[data-nuevo-color]").value.trim()) agregarColor();

    var p = borrador;
    var normalMenor = numero(formP.precio.value);
    var oferta = $("[data-en-oferta]").checked ? numero(formP.precioOferta.value) : 0;
    p.nombre = formP.nombre.value.trim();
    p.id = formP.id.value.trim().toUpperCase();
    p.categoria = formP.categoria.value;
    p.precio = oferta || normalMenor;
    p.antes = oferta ? normalMenor : 0;
    // El precio por mayor nunca queda más caro que lo que paga un cliente por menor.
    p.precioMayorista = Math.min(numero(formP.precioMayorista.value) || p.precio, p.precio);
    p.costo = numero(formP.costo.value);
    p.candente = numero(formP.candente.value);
    p.descripcion = formP.descripcion.value.trim();
    p.nuevo = formP.nuevo.checked;
    p.visible = formP.visible.checked;
    if (formP.controlStock.checked) {
      var s = {};
      p.talles.forEach(function (t) { s[t] = (p.stock && p.stock[t]) || 0; });
      p.stock = s;
    } else {
      p.stock = null;
    }

    var falta = !p.nombre ? "Poné el nombre." : !p.id ? "Poné un código." : !normalMenor ? "Poné el precio por menor." :
      $("[data-en-oferta]").checked && !oferta ? "Poné el precio de oferta, o apagá \"En oferta\"." :
      oferta && oferta >= normalMenor ? "El precio de oferta tiene que ser más barato que el normal." :
      !p.talles.length ? "Agregá al menos un talle." : !p.colores.length ? "Agregá al menos un color." : "";
    var repetido = catalogo.productos.some(function (x) { return x.id.toUpperCase() === p.id && x.id !== idOriginal; });
    if (!falta && repetido) falta = "Ya hay otra prenda con el código " + p.id + ".";
    if (falta) { $("[data-editor-error]").textContent = falta; return; }

    var nuevo = copia(catalogo);
    var i = nuevo.productos.findIndex(function (x) { return x.id === idOriginal; });
    if (i === -1) nuevo.productos.unshift(p); else nuevo.productos[i] = p;
    var boton = $("[data-guardar]");
    boton.disabled = true;
    guardarCatalogo(nuevo, idOriginal ? "Cambios guardados" : oferta ? "Prenda creada y puesta en oferta" : "Prenda creada")
      .then(function () { editor.close(); })
      .catch(function (err) { $("[data-editor-error]").textContent = err.message; })
      .then(function () { boton.disabled = false; });
  });

  $("[data-eliminar]").addEventListener("click", function () {
    var b = this;
    if (!confirmarConToque(b, "¿Seguro? Tocá de nuevo")) return;
    var nuevo = copia(catalogo);
    nuevo.productos = nuevo.productos.filter(function (x) { return x.id !== idOriginal; });
    b.disabled = true;
    guardarCatalogo(nuevo, "Prenda eliminada")
      .then(function () { editor.close(); })
      .catch(function (err) { $("[data-editor-error]").textContent = err.message; })
      .then(function () { b.disabled = false; });
  });

  /* ---------- Ofertas ---------- */
  function ofertasActivas() { return !catalogo || !catalogo.ajustes || catalogo.ajustes.ofertasActivas !== false; }

  function pintarOfertas() {
    var activas = ofertasActivas();
    var lista = catalogo.productos.filter(function (p) { return p.antes; })
      .sort(function (a, b) { return descuento(b) - descuento(a); });
    $("[data-ofertas-activas]").checked = activas;
    $("[data-ofertas-estado]").classList.toggle("interruptor-grande--apagado", !activas);
    $("[data-ofertas-titulo]").textContent = activas ? "Ofertas encendidas" : "Ofertas apagadas";
    $("[data-ofertas-texto]").textContent = activas
      ? (lista.length ? "La web muestra " + lista.length + (lista.length === 1 ? " prenda" : " prendas") + " en oferta." : "Encendida, pero no hay prendas en oferta todavía.")
      : "La sección no aparece en la web y las prendas se venden a su precio normal. Tu lista queda guardada para cuando la vuelvas a prender.";
    var grilla = $("[data-lista-ofertas]");
    grilla.classList.toggle("grilla--apagada", !activas);
    grilla.innerHTML = lista.map(function (p) {
      return '<li class="prenda">' +
        '<div class="prenda__foto">' + foto(p) + '<span class="sello">−' + descuento(p) + "%</span></div>" +
        '<div class="prenda__datos"><div class="prenda__nombre">' + esc(p.nombre) + "</div>" +
        '<div class="prenda__precio"><s>' + gs(p.antes) + "</s><b>" + gs(p.precio) + "</b></div>" +
        '<div class="prenda__acciones"><button class="boton boton--vidrio" data-cambiar-oferta="' + esc(p.id) + '">Cambiar precio</button>' +
        '<button class="boton boton--texto boton--peligro" data-sacar-oferta="' + esc(p.id) + '">Sacar</button></div></div></li>';
    }).join("");
    $("[data-nada-ofertas]").hidden = lista.length > 0;
  }

  $("[data-ofertas-activas]").addEventListener("change", function () {
    var nuevo = copia(catalogo);
    nuevo.ajustes = Object.assign({}, nuevo.ajustes, { ofertasActivas: this.checked });
    var on = this.checked;
    guardarCatalogo(nuevo, on ? "Ofertas encendidas: ya se ven en la web" : "Ofertas apagadas: la web muestra precios normales")
      .catch(function (err) { avisar(err.message, true); pintarOfertas(); });
  });
  $("[data-lista-ofertas]").addEventListener("click", function (e) {
    var cambiar = e.target.closest("[data-cambiar-oferta]");
    var sacar = e.target.closest("[data-sacar-oferta]");
    if (cambiar) { abrirSelectorOferta(); elegirParaOferta(cambiar.dataset.cambiarOferta); return; }
    if (!sacar || !confirmarConToque(sacar, "¿Sacar?")) return;
    var nuevo = copia(catalogo);
    var p = nuevo.productos.find(function (x) { return x.id === sacar.dataset.sacarOferta; });
    p.precio = p.antes;
    p.antes = 0;
    guardarCatalogo(nuevo, "Listo, " + p.nombre + " volvió a su precio normal").catch(function (err) { avisar(err.message, true); });
  });

  // Elegir una prenda que ya existe y ponerle precio de oferta
  var dialogoOferta = $("[data-dialogo-oferta]");
  var formO = $("[data-form-oferta]");
  var ofertaElegida = null;

  function abrirSelectorOferta() {
    if (!catalogo) return;
    ofertaElegida = null;
    $("[data-buscar-oferta]").value = "";
    pasoOferta(1);
    pintarSelector();
    dialogoOferta.showModal();
  }
  function pasoOferta(n) {
    $("[data-oferta-paso1]").hidden = n !== 1;
    $("[data-oferta-paso2]").hidden = n !== 2;
    $("[data-oferta-pie]").hidden = n !== 2;
    $("[data-oferta-error]").textContent = "";
    $("[data-oferta-titulo]").textContent = n === 1 ? "¿Qué prenda ponés en oferta?" : "Precio de oferta";
  }
  function pintarSelector() {
    var q = normal($("[data-buscar-oferta]").value);
    var lista = catalogo.productos.filter(function (p) { return !q || normal(p.nombre + " " + p.id).indexOf(q) !== -1; });
    $("[data-selector-prendas]").innerHTML = lista.map(function (p) {
      return '<li><button type="button" data-elegir="' + esc(p.id) + '"><div class="prenda__foto">' + foto(p) +
        (p.antes ? '<span class="sello">−' + descuento(p) + "%</span>" : "") + "</div>" +
        "<span>" + esc(p.nombre) + "</span><small>" + (p.antes ? "Ya en oferta · " + gs(p.precio) : gs(p.precio)) + "</small></button></li>";
    }).join("");
  }
  $("[data-buscar-oferta]").addEventListener("input", pintarSelector);
  $("[data-selector-prendas]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-elegir]");
    if (b) elegirParaOferta(b.dataset.elegir);
  });
  function elegirParaOferta(id) {
    ofertaElegida = porId(id);
    if (!ofertaElegida) return;
    var normalMenor = ofertaElegida.antes || ofertaElegida.precio;
    $("[data-oferta-prenda]").innerHTML = '<div class="miniatura">' + foto(ofertaElegida) + "</div><div><b>" + esc(ofertaElegida.nombre) +
      "</b><span>Precio normal: " + gs(normalMenor) + "</span></div>";
    formO.precioOferta.value = ofertaElegida.antes ? miles(ofertaElegida.precio) : "";
    actualizarAhorro();
    pasoOferta(2);
    setTimeout(function () { formO.precioOferta.focus(); }, 40);
  }
  function actualizarAhorro() {
    if (!ofertaElegida) return;
    var normalMenor = ofertaElegida.antes || ofertaElegida.precio;
    var n = numero(formO.precioOferta.value);
    $("[data-oferta-ahorro]").textContent = n && n < normalMenor
      ? "En la web se va a ver " + gs(normalMenor) + " tachado y el sello −" + Math.round((1 - n / normalMenor) * 100) + "%."
      : "Escribí el precio o tocá un descuento.";
  }
  formO.precioOferta.addEventListener("input", actualizarAhorro);
  formO.addEventListener("click", function (e) { if (e.target.closest("[data-desc]")) setTimeout(actualizarAhorro, 0); });
  $("[data-oferta-volver]").addEventListener("click", function () { pasoOferta(1); });
  $$("[data-cerrar-oferta]").forEach(function (b) { b.addEventListener("click", function () { dialogoOferta.close(); }); });
  dialogoOferta.addEventListener("click", function (e) { if (e.target === dialogoOferta) dialogoOferta.close(); });
  formO.addEventListener("submit", function (e) {
    e.preventDefault();
    var normalMenor = ofertaElegida.antes || ofertaElegida.precio;
    var n = numero(formO.precioOferta.value);
    if (!n) { $("[data-oferta-error]").textContent = "Poné el precio de oferta."; return; }
    if (n >= normalMenor) { $("[data-oferta-error]").textContent = "Tiene que ser más barato que " + gs(normalMenor) + "."; return; }
    var nuevo = copia(catalogo);
    var p = nuevo.productos.find(function (x) { return x.id === ofertaElegida.id; });
    p.antes = normalMenor;
    p.precio = n;
    if (p.precioMayorista > n) p.precioMayorista = n;
    var b = $("[data-oferta-guardar]");
    b.disabled = true;
    guardarCatalogo(nuevo, p.nombre + " quedó en oferta a " + gs(n) + (ofertasActivas() ? "" : " (las ofertas están apagadas)"))
      .then(function () { dialogoOferta.close(); })
      .catch(function (err) { $("[data-oferta-error]").textContent = err.message; })
      .then(function () { b.disabled = false; });
  });

  /* ---------- Ajustes ---------- */
  function pintarAjustes() {
    var f = $("[data-form-ajustes]");
    if (document.activeElement !== f.mayoristaMinimo) f.mayoristaMinimo.value = (catalogo.ajustes && catalogo.ajustes.mayoristaMinimo) || 6;
    $("[data-lista-categorias]").innerHTML = Object.keys(catalogo.categorias).map(function (k) {
      var n = catalogo.productos.filter(function (p) { return p.categoria === k; }).length;
      return '<li><input value="' + esc(catalogo.categorias[k]) + '" data-categoria="' + esc(k) + '" aria-label="Nombre de la categoría" maxlength="60">' +
        "<small>" + n + (n === 1 ? " prenda" : " prendas") + "</small>" +
        '<button type="button" class="boton boton--texto boton--chico boton--peligro" data-borrar-categoria="' + esc(k) + '"' + (n ? " disabled" : "") + ">Borrar</button></li>";
    }).join("");
  }
  $("[data-form-ajustes]").addEventListener("submit", function (e) {
    e.preventDefault();
    var nuevo = copia(catalogo);
    nuevo.ajustes = Object.assign({}, nuevo.ajustes, { mayoristaMinimo: Number(e.target.mayoristaMinimo.value) });
    guardarCatalogo(nuevo, "Ajustes guardados").catch(function (err) { avisar(err.message, true); });
  });
  $("[data-lista-categorias]").addEventListener("change", function (e) {
    var k = e.target.dataset.categoria;
    if (!k) return;
    var nombre = e.target.value.trim();
    if (!nombre) { e.target.value = catalogo.categorias[k]; return; }
    var nuevo = copia(catalogo);
    nuevo.categorias[k] = nombre;
    guardarCatalogo(nuevo, "Categoría renombrada").catch(function (err) { avisar(err.message, true); });
  });
  $("[data-lista-categorias]").addEventListener("click", function (e) {
    var k = e.target.dataset.borrarCategoria;
    if (!k) return;
    var nuevo = copia(catalogo);
    delete nuevo.categorias[k];
    guardarCatalogo(nuevo, "Categoría borrada").catch(function (err) { avisar(err.message, true); });
  });
  $("[data-form-categoria]").addEventListener("submit", function (e) {
    e.preventDefault();
    var nombre = e.target.nombre.value.trim();
    var clave = normal(nombre).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
    if (!clave) return;
    if (catalogo.categorias[clave]) { avisar("Esa categoría ya existe.", true); return; }
    var nuevo = copia(catalogo);
    nuevo.categorias[clave] = nombre;
    guardarCatalogo(nuevo, "Categoría agregada").then(function () { e.target.reset(); }).catch(function (err) { avisar(err.message, true); });
  });

  /* ---------- Pedidos ---------- */
  var cargandoPedidos = false;
  function cargarPedidos() {
    if (cargandoPedidos) return;
    cargandoPedidos = true;
    api("/api/admin/pedidos").then(function (r) {
      pedidos = r.pedidos;
      pintarPedidos();
      pintarFinanzas();
      if (catalogo) pintarInicio();
      mostrarBloqueEjemplo();
    }).catch(function (err) {
      if (err.estado !== 401) avisar(err.message, true);
    }).then(function () { cargandoPedidos = false; });
  }
  $("[data-recargar-pedidos]").addEventListener("click", function () { cargarPedidos(); avisar("Pedidos actualizados"); });
  setInterval(function () {
    if (!document.hidden && !$('[data-vista="app"]').hidden) cargarPedidos();
  }, 60000);

  var ACTIVOS = ["nuevo", "confirmado", "pagado", "enviado"];
  var VENTA = ["confirmado", "pagado", "enviado", "entregado"];

  function pintarPedidos() {
    var nuevos = pedidos.filter(function (p) { return p.estado === "nuevo"; }).length;
    var burbuja = $("[data-burbuja]");
    burbuja.hidden = !nuevos;
    burbuja.textContent = nuevos;

    var cuenta = function (f) { return pedidos.filter(f).length; };
    var filtros = [["activos", "En curso", cuenta(function (p) { return ACTIVOS.indexOf(p.estado) !== -1; })]]
      .concat(ESTADOS.map(function (e) { return [e[0], e[1], cuenta(function (p) { return p.estado === e[0]; })]; }))
      .concat([["todos", "Todos", pedidos.length]]);
    $("[data-filtro-estado]").innerHTML = filtros.map(function (f) {
      return '<button aria-pressed="' + (filtroEstado === f[0]) + '" data-valor="' + f[0] + '">' + f[1] + "<small>" + f[2] + "</small></button>";
    }).join("");

    var q = normal($("[data-buscar-pedido]").value);
    var lista = pedidos.filter(function (p) {
      if (filtroEstado === "activos" && ACTIVOS.indexOf(p.estado) === -1) return false;
      if (filtroEstado !== "activos" && filtroEstado !== "todos" && p.estado !== filtroEstado) return false;
      return !q || normal(p.codigo + " " + p.cliente.nombre + " " + p.cliente.direccion).indexOf(q) !== -1;
    });

    $("[data-lista-pedidos]").innerHTML = lista.slice(0, 150).map(pedidoHTML).join("");
    $("[data-nada-pedidos]").hidden = lista.length > 0;
    $("[data-nada-pedidos]").textContent = pedidos.length ? "No hay pedidos con ese filtro." :
      "Todavía no entró ningún pedido. Cuando un cliente envíe su pedido desde la web, aparece acá.";
  }

  function pedidoHTML(p) {
    var abiertoYa = abierto[p.codigo] || (p.estado === "nuevo" && abierto[p.codigo] !== false);
    var entrega = p.cliente.entrega === "envio" ? "Envío" : "Retiro";
    var cab = '<button class="pedido__cab" data-desplegar="' + esc(p.codigo) + '" aria-expanded="' + !!abiertoYa + '">' +
      '<span class="pedido__codigo">' + esc(p.codigo) + "</span>" +
      '<span class="pedido__cliente">' + esc(p.cliente.nombre) + "<small>" + cuando(p.fecha) + " · " + entrega + "</small></span>" +
      '<span class="estado estado--' + p.estado + '">' + NOMBRE_ESTADO[p.estado] + "</span>" +
      '<span class="pedido__total"><b>' + gs(p.total) + "</b><small>" + p.unidades + (p.unidades === 1 ? " prenda" : " prendas") +
      (p.porMayor ? " · por mayor" : "") + "</small></span></button>";
    if (!abiertoYa) return '<li class="pedido' + (p.estado === "nuevo" ? " pedido--nuevo" : "") + '">' + cab + "</li>";

    var items = p.items.map(function (i) {
      return '<li><div class="miniatura">' + foto(porId(i.id)) + "</div><div>" + i.cant + " × " + esc(i.nombre) + "<br><span>Talle " + esc(i.talle) + " · " + esc(i.color) +
        "</span></div><b>" + gs(i.precio * i.cant) + "</b></li>";
    }).join("");
    var sig = SIGUIENTE[p.estado];
    var principal = sig ? '<button type="button" class="boton boton--rojo boton--chico" data-estado="' + sig[0] + '" data-codigo="' + esc(p.codigo) + '">' + sig[1] + "</button>" : "";
    var cancelar = p.estado !== "cancelado" && p.estado !== "entregado"
      ? '<button type="button" class="boton boton--texto boton--chico boton--peligro" data-estado="cancelado" data-codigo="' + esc(p.codigo) + '">Cancelar pedido</button>' : "";
    var otros = ESTADOS.map(function (e) {
      return '<button type="button" data-estado="' + e[0] + '" data-codigo="' + esc(p.codigo) + '" aria-pressed="' + (p.estado === e[0]) + '">' + e[1] + "</button>";
    }).join("");
    var notaStock = p.stockDescontado ? "<b>✓ Stock descontado.</b> Si lo cancelás, vuelve al stock."
      : p.estado === "cancelado" ? "Cancelado: no se descontó stock."
      : "Al confirmarlo se descuenta del stock.";
    return '<li class="pedido' + (p.estado === "nuevo" ? " pedido--nuevo" : "") + '">' + cab +
      '<div class="pedido__detalle"><ul class="pedido__items">' + items + "</ul>" +
      '<div class="pedido__info"><dl>' +
      "<dt>Fecha</dt><dd>" + new Date(p.fecha).toLocaleString("es-PY", { dateStyle: "medium", timeStyle: "short" }) + "</dd>" +
      "<dt>Tipo</dt><dd>" + (p.modo === "mayorista" ? (p.porMayor ? "Por mayor" : "Pidió por mayor, sin llegar al mínimo") : "Por menor") + "</dd>" +
      "<dt>Entrega</dt><dd>" + (p.cliente.entrega === "envio" ? "Envío a " + esc(p.cliente.direccion) : "Retiro en " + esc(p.cliente.sucursal)) + "</dd>" +
      "<dt>Total</dt><dd><b>" + gs(p.total) + "</b></dd></dl>" +
      '<div class="siguiente">' + principal + cancelar + "</div>" +
      '<p class="nota-stock">' + notaStock + "</p>" +
      '<details class="otros-estados"><summary>Cambiar a otro estado</summary><div class="chips">' + otros + "</div></details>" +
      '<label class="campo"><span>Nota interna</span><textarea rows="2" data-nota="' + esc(p.codigo) + '" placeholder="Ej.: pagó por transferencia, sale el martes">' + esc(p.nota) + "</textarea></label>" +
      "</div></div></li>";
  }

  $("[data-filtro-estado]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-valor]");
    if (b) { filtroEstado = b.dataset.valor; pintarPedidos(); }
  });
  $("[data-buscar-pedido]").addEventListener("input", pintarPedidos);
  $("[data-lista-pedidos]").addEventListener("click", function (e) {
    var d = e.target.closest("[data-desplegar]");
    if (d) {
      abierto[d.dataset.desplegar] = d.getAttribute("aria-expanded") !== "true";
      pintarPedidos();
      return;
    }
    var b = e.target.closest("[data-estado]");
    if (!b || b.getAttribute("aria-pressed") === "true") return;
    if (b.dataset.estado === "cancelado" && !confirmarConToque(b, "¿Cancelar? Tocá de nuevo")) return;
    $$("[data-codigo]", b.closest(".pedido")).forEach(function (x) { x.disabled = true; });
    cambiarPedido({ codigo: b.dataset.codigo, estado: b.dataset.estado }, "Pedido " + NOMBRE_ESTADO[b.dataset.estado].toLowerCase());
  });
  $("[data-lista-pedidos]").addEventListener("change", function (e) {
    var c = e.target.dataset.nota;
    if (c) cambiarPedido({ codigo: c, nota: e.target.value }, "Nota guardada");
  });

  function cambiarPedido(cambio, mensaje) {
    api("/api/admin/pedidos", { method: "PATCH", json: cambio }).then(function (r) {
      var i = pedidos.findIndex(function (p) { return p.codigo === r.pedido.codigo; });
      if (i !== -1) pedidos[i] = r.pedido;
      abierto[r.pedido.codigo] = true;
      pintarPedidos();
      pintarFinanzas();
      avisar(r.aviso || mensaje, !!r.aviso);
      if (cambio.estado) cargarCatalogo(); // el stock pudo cambiar
    }).catch(function (err) { avisar(err.message, true); pintarPedidos(); });
  }

  function mostrarBloqueEjemplo() {
    $("[data-bloque-ejemplo]").hidden = !pedidos.some(function (p) { return p.demo; }) && !movimientos.some(function (m) { return m.demo; });
  }

  /* ---------- Finanzas ---------- */
  var movimientos = [];
  var opcionesMov = { categorias: { ingreso: [], gasto: [] }, medios: [] };
  var periodo = "mes";
  var filtroMov = "todos";

  function cargarMovimientos() {
    return api("/api/admin/finanzas").then(function (r) {
      movimientos = r.movimientos;
      opcionesMov = { categorias: r.categorias, medios: r.medios };
      pintarFinanzas();
      $("[data-bloque-ejemplo]").hidden = !pedidos.some(function (p) { return p.demo; }) && !movimientos.some(function (m) { return m.demo; });
    }).catch(function (err) { if (err.estado !== 401) avisar(err.message, true); });
  }

  function fechaLocal(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function rango() {
    var hoy = new Date();
    var desde, hasta = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);
    if (periodo === "mes") desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    else if (periodo === "pasado") { desde = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1); hasta = new Date(hoy.getFullYear(), hoy.getMonth(), 1); }
    else if (periodo === "90") desde = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 89);
    else desde = new Date(hoy.getFullYear(), 0, 1);
    return { desde: desde, hasta: hasta, d: fechaLocal(desde), h: fechaLocal(hasta) };
  }

  // Une ventas web y movimientos cargados a mano en una sola lista de la caja.
  function filasCaja(r) {
    var filas = [];
    pedidos.forEach(function (p) {
      if (VENTA.indexOf(p.estado) === -1) return;
      var f = fechaLocal(new Date(p.fecha));
      if (f < r.d || f >= r.h) return;
      filas.push({
        fecha: f, tipo: "ingreso", categoria: p.porMayor ? "Venta web por mayor" : "Venta web por menor",
        concepto: "Pedido " + p.codigo + " · " + p.cliente.nombre, medio: p.estado === "confirmado" ? "Por cobrar" : "Web",
        sucursal: p.cliente.sucursal || "", monto: p.total, web: true, pedido: p,
        costo: p.items.reduce(function (s, i) { return s + (i.costo || 0) * i.cant; }, 0),
      });
    });
    movimientos.forEach(function (m) { if (m.fecha >= r.d && m.fecha < r.h) filas.push(m); });
    return filas.sort(function (a, b) { return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0; });
  }

  function suma(lista, f) { return lista.reduce(function (s, x) { return s + (f ? f(x) : x.monto); }, 0); }
  function agrupar(lista, clave) {
    var g = {};
    lista.forEach(function (x) { var k = clave(x); g[k] = (g[k] || 0) + x.monto; });
    return Object.keys(g).map(function (k) { return [k, g[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  }
  function porcentaje(a, b) { return b ? Math.round((a / b) * 100) + "%" : "–"; }

  function pintarFinanzas() {
    var r = rango();
    var filas = filasCaja(r);
    var ingresos = filas.filter(function (f) { return f.tipo === "ingreso"; });
    var gastos = filas.filter(function (f) { return f.tipo === "gasto"; });
    var web = ingresos.filter(function (f) { return f.web; });
    var totalIng = suma(ingresos), totalGas = suma(gastos), totalWeb = suma(web);
    var resultado = totalIng - totalGas;
    var costoWeb = suma(web, function (f) { return f.costo; });
    var conCosto = web.length && web.every(function (f) { return f.costo > 0; });
    var porCobrar = pedidos.filter(function (p) { return p.estado === "confirmado"; });
    var mayorGasto = agrupar(gastos, function (g) { return g.categoria; })[0];

    $("[data-kpis]").innerHTML =
      '<div class="dato"><span>Ingresos</span><b>' + gs(totalIng) + "</b><small>Web " + gs(totalWeb) + " · Local " + gs(totalIng - totalWeb) + "</small></div>" +
      '<div class="dato"><span>Gastos</span><b>' + gs(totalGas) + "</b><small>" + (mayorGasto ? "El mayor: " + esc(mayorGasto[0]) + " (" + porcentaje(mayorGasto[1], totalGas) + ")" : "Sin gastos cargados") + "</small></div>" +
      '<div class="dato ' + (resultado >= 0 ? "dato--bien" : "dato--mal") + '"><span>Resultado</span><b>' + (resultado < 0 ? "−" : "") + gs(Math.abs(resultado)) + "</b><small>" +
        (!totalIng ? "Ingresos menos gastos" : resultado >= 0 ? "Queda el " + porcentaje(resultado, totalIng) + " de lo que entra" : "Se gastó más de lo que entró") + "</small></div>" +
      '<div class="dato"><span>Ganancia en ventas web</span><b>' + (conCosto ? gs(totalWeb - costoWeb) : "–") + "</b><small>" +
        (conCosto ? porcentaje(totalWeb - costoWeb, totalWeb) + " sobre lo vendido, descontando el costo" : "Cargá el costo de las prendas para verla") + "</small></div>" +
      '<div class="dato' + (porCobrar.length ? " dato--aviso" : "") + '"><span>Por cobrar</span><b>' + gs(suma(porCobrar, function (p) { return p.total; })) + "</b><small>" +
        porCobrar.length + (porCobrar.length === 1 ? " pedido confirmado sin pago" : " pedidos confirmados sin pago") + "</small></div>";

    pintarGrafico(r, ingresos, gastos);

    var maxCanal = 0;
    var canales = agrupar(ingresos, function (f) { return f.web ? f.categoria : f.categoria === "Venta en local" && f.sucursal ? "Local " + f.sucursal.split(",")[0] : f.categoria; });
    canales.forEach(function (c) { maxCanal = Math.max(maxCanal, c[1]); });
    $("[data-por-canal]").innerHTML = rankingHTML(canales, maxCanal, totalIng) || '<li class="vacio">Sin ingresos en este período.</li>';
    var cats = agrupar(gastos, function (g) { return g.categoria; });
    $("[data-por-categoria]").innerHTML = rankingHTML(cats, cats.length ? cats[0][1] : 0, totalGas, true) || '<li class="vacio">Sin gastos en este período.</li>';

    var vendidos = {};
    web.forEach(function (f) {
      f.pedido.items.forEach(function (i) {
        var v = vendidos[i.id] || (vendidos[i.id] = { nombre: i.nombre, unidades: 0, monto: 0 });
        v.unidades += i.cant; v.monto += i.precio * i.cant;
      });
    });
    var top = Object.keys(vendidos).map(function (k) { return vendidos[k]; }).sort(function (a, b) { return b.unidades - a.unidades || b.monto - a.monto; }).slice(0, 5);
    $("[data-mas-vendido]").innerHTML = top.map(function (v) {
      return "<li><span>" + esc(v.nombre) + "</span><b>" + v.unidades + (v.unidades === 1 ? " prenda" : " prendas") + "</b><small>" + gs(v.monto) + "</small></li>";
    }).join("") || '<li class="vacio">Sin ventas web en este período.</li>';

    var lista = filas.filter(function (f) { return filtroMov === "todos" || f.tipo === filtroMov; });
    $("[data-movimientos]").innerHTML = lista.slice(0, 300).map(function (f) {
      var d = f.fecha.split("-");
      return '<tr class="' + (f.web ? "fila--web" : "") + '"><td class="fecha">' + d[2] + "/" + d[1] + "</td>" +
        "<td>" + esc(f.concepto) + (f.sucursal && !f.web ? "<small>" + esc(f.sucursal.split(",")[0]) + "</small>" : "") + "</td>" +
        '<td><span class="cat cat--' + f.tipo + '">' + esc(f.categoria) + "</span></td>" +
        "<td>" + esc(f.medio) + "</td>" +
        '<td class="num ' + f.tipo + '">' + (f.tipo === "gasto" ? "−" : "+") + miles(f.monto) + "</td>" +
        "<td>" + (f.web ? '<button class="mini" data-ver-pedido="' + esc(f.pedido.codigo) + '" title="Ver pedido" aria-label="Ver pedido">›</button>'
          : '<button class="mini mini--borrar" data-borrar-mov="' + esc(f.id) + '" title="Borrar" aria-label="Borrar movimiento">×</button>') + "</td></tr>";
    }).join("");
    $("[data-nada-mov]").hidden = lista.length > 0;
  }

  function rankingHTML(filas, max, total, gasto) {
    return filas.map(function (c) {
      return '<li><div class="ranking__fila"><span>' + esc(c[0]) + "</span><b>" + gs(c[1]) + "</b></div>" +
        '<div class="ranking__barra' + (gasto ? " ranking__barra--gasto" : "") + '"><i style="width:' + Math.max(2, (c[1] / max) * 100).toFixed(1) + '%"></i></div>' +
        "<small>" + porcentaje(c[1], total) + " del total</small></li>";
    }).join("");
  }

  // Barras de ingresos por semana (o por mes en "Este año"). Una sola serie, valor al pasar el mouse.
  function pintarGrafico(r, ingresos) {
    var porMes = periodo === "anio";
    var cubetas = [];
    if (porMes) {
      for (var m = 0; m <= new Date().getMonth(); m++) {
        var ini = new Date(r.desde.getFullYear(), m, 1);
        cubetas.push({ d: fechaLocal(ini), h: fechaLocal(new Date(ini.getFullYear(), m + 1, 1)), etiqueta: ini.toLocaleDateString("es-PY", { month: "short" }) });
      }
    } else {
      // semanas que empiezan el lunes
      var inicio = new Date(r.desde);
      inicio.setDate(inicio.getDate() - ((inicio.getDay() + 6) % 7));
      for (var s = new Date(inicio); s < r.hasta; s.setDate(s.getDate() + 7)) {
        var fin = new Date(s); fin.setDate(fin.getDate() + 7);
        cubetas.push({ d: fechaLocal(s), h: fechaLocal(fin), etiqueta: s.getDate() + "/" + (s.getMonth() + 1) });
      }
    }
    cubetas.forEach(function (c) {
      var dentro = ingresos.filter(function (f) { return f.fecha >= c.d && f.fecha < c.h; });
      c.total = suma(dentro);
      c.web = suma(dentro.filter(function (f) { return f.web; }));
    });
    var max = Math.max.apply(null, cubetas.map(function (c) { return c.total; }).concat([1]));
    var mejor = cubetas.reduce(function (a, c) { return c.total > a.total ? c : a; }, cubetas[0] || { total: 0 });
    $("[data-grafico-nota]").textContent = porMes ? "Pasá el mouse por una barra para ver el detalle" : "Semanas de lunes a domingo";
    $("[data-grafico-titulo]").textContent = porMes ? "Ingresos por mes" : "Ingresos por semana";
    $("[data-grafico-semanas]").innerHTML = cubetas.map(function (c) {
      var alto = (c.total / max) * 100;
      var detalle = (porMes ? "Mes de " : "Semana del ") + c.etiqueta + ": " + gs(c.total) + " (web " + gs(c.web) + ", local " + gs(c.total - c.web) + ")";
      return '<div class="barras__col" tabindex="0" aria-label="' + esc(detalle) + '">' +
        '<div class="barras__tip">' + esc(detalle) + "</div>" +
        '<div class="barras__area"><div class="barras__barra" style="height:' + alto.toFixed(1) + '%"></div>' +
        (c === mejor && c.total ? '<span class="barras__valor" style="bottom:' + alto.toFixed(1) + '%">' + abreviar(c.total) + "</span>" : "") + "</div>" +
        '<span class="barras__etiqueta">' + esc(c.etiqueta) + "</span></div>";
    }).join("");
  }
  function abreviar(n) {
    if (!n) return "Gs. 0";
    return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(".", ",") + " M" : Math.round(n / 1000) + " mil";
  }

  $("[data-periodo]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-valor]");
    if (!b) return;
    periodo = b.dataset.valor;
    $$("[data-valor]", e.currentTarget).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
    pintarFinanzas();
  });
  $("[data-filtro-mov]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-valor]");
    if (!b) return;
    filtroMov = b.dataset.valor;
    $$("[data-valor]", e.currentTarget).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
    pintarFinanzas();
  });
  $("[data-movimientos]").addEventListener("click", function (e) {
    var ver = e.target.closest("[data-ver-pedido]");
    if (ver) {
      abierto[ver.dataset.verPedido] = true;
      filtroEstado = "todos";
      $("[data-buscar-pedido]").value = ver.dataset.verPedido;
      ir("pedidos");
      return;
    }
    var b = e.target.closest("[data-borrar-mov]");
    if (!b) return;
    if (b.dataset.confirmar !== "1") { b.dataset.confirmar = "1"; b.textContent = "¿Borrar?"; b.classList.add("mini--confirmar"); return; }
    api("/api/admin/finanzas?id=" + encodeURIComponent(b.dataset.borrarMov), { method: "DELETE" })
      .then(function (r) { movimientos = r.movimientos; pintarFinanzas(); avisar("Movimiento borrado"); })
      .catch(function (err) { avisar(err.message, true); });
  });

  // Registrar gasto o ingreso
  var dialogoMov = $("[data-dialogo-mov]");
  var formM = $("[data-form-mov]");
  function opcionesMovimiento() {
    var tipo = formM.tipo.value;
    formM.categoria.innerHTML = (opcionesMov.categorias[tipo] || []).map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("");
    formM.concepto.placeholder = tipo === "gasto" ? "Ej.: Alquiler local Luque" : "Ej.: Ventas del día en Villa Elisa";
  }
  $("[data-nuevo-movimiento]").addEventListener("click", function () {
    formM.reset();
    formM.fecha.value = fechaLocal(new Date());
    formM.medio.innerHTML = opcionesMov.medios.map(function (m) { return "<option>" + esc(m) + "</option>"; }).join("");
    var sucs = (window.TIENDA && window.TIENDA.sucursales) || [];
    formM.sucursal.innerHTML = '<option value="">General</option>' + sucs.map(function (s) { return "<option>" + esc(s.nombre) + "</option>"; }).join("");
    opcionesMovimiento();
    $("[data-mov-error]").textContent = "";
    dialogoMov.showModal();
    setTimeout(function () { formM.monto.focus(); }, 60);
  });
  formM.addEventListener("change", function (e) { if (e.target.name === "tipo") opcionesMovimiento(); });
  $$("[data-cerrar-mov]").forEach(function (b) { b.addEventListener("click", function () { dialogoMov.close(); }); });
  dialogoMov.addEventListener("click", function (e) { if (e.target === dialogoMov) dialogoMov.close(); });
  $$("[data-gs]", formM).forEach(function (input) {
    input.addEventListener("input", function () { var n = numero(input.value); input.value = n ? miles(n) : ""; });
  });
  formM.addEventListener("submit", function (e) {
    e.preventDefault();
    var datos = {
      tipo: formM.tipo.value, monto: numero(formM.monto.value), concepto: formM.concepto.value.trim(), categoria: formM.categoria.value,
      fecha: formM.fecha.value, medio: formM.medio.value, sucursal: formM.sucursal.value,
    };
    if (!datos.monto) { $("[data-mov-error]").textContent = "Poné el monto."; return; }
    if (!datos.concepto) { $("[data-mov-error]").textContent = "Escribí un concepto."; return; }
    var b = $("button:not([type])", formM);
    b.disabled = true;
    api("/api/admin/finanzas", { method: "POST", json: datos }).then(function (r) {
      movimientos = r.movimientos;
      pintarFinanzas();
      dialogoMov.close();
      avisar(datos.tipo === "gasto" ? "Gasto registrado" : "Ingreso registrado");
    }).catch(function (err) { $("[data-mov-error]").textContent = err.message; })
      .then(function () { b.disabled = false; });
  });

  // Exportar para el contador (CSV que abre Excel)
  $("[data-exportar]").addEventListener("click", function () {
    var r = rango();
    var filas = filasCaja(r);
    var celda = function (v) { v = String(v == null ? "" : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lineas = [["Fecha", "Tipo", "Categoría", "Concepto", "Medio", "Sucursal", "Monto"].join(";")].concat(filas.map(function (f) {
      return [f.fecha, f.tipo === "gasto" ? "Gasto" : "Ingreso", f.categoria, f.concepto, f.medio, f.sucursal, (f.tipo === "gasto" ? -1 : 1) * f.monto].map(celda).join(";");
    }));
    var blob = new Blob(["\ufeff" + lineas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "alstore-caja-" + r.d + "-a-" + fechaLocal(new Date(r.hasta.getTime() - 864e5)) + ".csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });

  // Borrar datos de ejemplo
  $("[data-borrar-ejemplo]").addEventListener("click", function () {
    var b = this;
    if (b.dataset.confirmar !== "1") { b.dataset.confirmar = "1"; b.textContent = "¿Seguro? Tocá de nuevo para borrar"; return; }
    b.disabled = true;
    api("/api/admin/ejemplo", { method: "POST" }).then(function (r) {
      avisar("Listo: se borraron " + r.pedidos + " pedidos y " + r.movimientos + " movimientos de ejemplo");
      cargarPedidos();
      cargarMovimientos();
    }).catch(function (err) { avisar(err.message, true); })
      .then(function () { b.disabled = false; b.dataset.confirmar = ""; b.textContent = "Borrar pedidos y caja de ejemplo"; });
  });


  /* ---------- Arranque ---------- */
  api("/api/login").then(function (r) { r.sesion ? iniciar() : mostrar("login"); })
    .catch(function () { mostrar("login"); });
})();
