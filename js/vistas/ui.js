/**
 * Catálogo de componentes (#/ui) — Fase 0.
 * Muestra cada componente en claro y oscuro de forma simultánea.
 */

import { icono } from "../core/iconos.js";
import {
  cabeceraApp,
  etiquetaEstado,
  aviso,
  cerrarModal,
} from "../core/componentes.js";
import {
  alCambiarDatos,
  obtener,
  restablecerDatos,
  transaccion,
} from "../core/datos.js";
import { usuarioActual } from "../core/sesion.js";
import { contextoOperacion, fechasDisponiblesDemo } from "../core/operacion.js";
import { capitalizar, formatearFecha, formatearFechaDia, formatearFechaSinDia } from "../core/formatos.js";
import { recargarRuta } from "../core/router.js";

const ESTADOS = [
  "creado",
  "pendiente-cobro",
  "cobrado",
  "pendiente",
  "en-proceso",
  "por-entregar",
  "entregado",
  "cancelado",
];

const TOKENS = [
  ["bg", "Fondo"],
  ["surface", "Superficie"],
  ["surface-2", "Superficie 2"],
  ["border", "Borde"],
  ["text", "Texto"],
  ["text-muted", "Texto suave"],
  ["primary", "Primario"],
  ["secondary", "Secundario"],
  ["info", "Información"],
  ["gold", "Dorado"],
  ["orange", "Naranja"],
  ["danger", "Peligro"],
  ["success", "Éxito"],
];

/** Envuelve un contenido en dos muestras: tema claro y tema oscuro. */
function muestras(contenido, { columna = false, ancha = false } = {}) {
  const clase = `kb-sample ${columna ? "kb-sample--column" : ""}`;
  return `
    <div class="kb-samples-pair ${ancha ? "kb-samples-pair--wide" : ""}">
      <div class="${clase}" data-tema="claro">
        <p class="kb-sample__title">${icono("sol")} Claro</p>
        <div class="kb-sample__stack">${contenido}</div>
      </div>
      <div class="${clase}" data-tema="oscuro">
        <p class="kb-sample__title">${icono("luna")} Oscuro</p>
        <div class="kb-sample__stack">${contenido}</div>
      </div>
    </div>`;
}

function seccion(titulo, nota, contenido) {
  return `
    <section class="kb-section" aria-labelledby="sec-${titulo.replace(/\s+/g, "-")}">
      <div class="kb-section__header">
        <h2 class="kb-section__title" id="sec-${titulo.replace(/\s+/g, "-")}">${titulo}</h2>
        ${nota ? `<p class="kb-section__note">${nota}</p>` : ""}
      </div>
      ${contenido}
    </section>`;
}

const botones = `
  <button class="kb-btn kb-btn--primary" type="button">${icono("check")} Confirmar cobro</button>
  <button class="kb-btn kb-btn--secondary" type="button">Por entregar</button>
  <button class="kb-btn kb-btn--danger" type="button">${icono("equis")} Cancelar</button>
  <button class="kb-btn kb-btn--outline" type="button">Editar</button>
  <button class="kb-btn kb-btn--ghost" type="button">Ver detalle</button>
  <button class="kb-btn kb-btn--sm" type="button">Chico</button>
  <button class="kb-btn kb-btn--icon" type="button" aria-label="Buscar">${icono("buscar")}</button>
  <button class="kb-btn" type="button" disabled>Deshabilitado</button>
  <button class="kb-btn kb-btn--primary" type="button" aria-busy="true" aria-live="polite">
    <span class="girador" aria-hidden="true"></span> Procesando…
  </button>`;

const etiquetas = ESTADOS.map((estado) => etiquetaEstado(estado)).join("");

const campos = `
  <div class="kb-card">
    <p class="kb-panel__title">Formulario de ejemplo</p>
    <div class="kb-form">
      <div class="kb-field">
        <span class="kb-label">Nombre del producto</span>
        <input class="kb-input" type="text" value="Cerveza artesanal" aria-label="Nombre del producto" autocomplete="off">
        <p class="kb-hint">Texto de apoyo para el campo.</p>
      </div>
      <div class="kb-field">
        <span class="kb-label">Categoría</span>
        <select class="kb-select" aria-label="Categoría">
          <option>Cerveza</option>
          <option>Trago</option>
          <option>Bebida rápida / botella grande</option>
        </select>
      </div>
      <div class="kb-field">
        <span class="kb-label">Cantidad</span>
        <input class="kb-input" type="number" value="0" aria-invalid="true" aria-label="Cantidad">
        <p class="kb-error">${icono("alerta")} La cantidad debe ser mayor que cero.</p>
      </div>
      <div class="kb-field">
        <span class="kb-label">Estado</span>
        <label class="kb-switch">
          <input type="checkbox" checked>
          <span>Producto activo</span>
        </label>
      </div>
      <div class="kb-field kb-field--wide">
        <span class="kb-label">Descripción</span>
        <textarea class="kb-textarea" rows="2" aria-label="Descripción">Cerveza artesanal de la selva, servida bien fría.</textarea>
      </div>
      <fieldset class="kb-field kb-field--wide">
        <legend class="kb-label">Categorías que atiende</legend>
        <div class="kb-chips">
          <label class="kb-chipcheck"><input type="checkbox" checked><span>Cerveza</span></label>
          <label class="kb-chipcheck"><input type="checkbox"><span>Trago</span></label>
          <label class="kb-chipcheck"><input type="checkbox" checked><span>Bebida rápida</span></label>
        </div>
      </fieldset>
      <fieldset class="kb-field">
        <legend class="kb-label">Tipo de grupo</legend>
        <div class="kb-chips">
          <label class="kb-chipcheck"><input type="radio" checked><span>Bartender</span></label>
          <label class="kb-chipcheck"><input type="radio" ><span>Atención en barra</span></label>
        </div>
      </fieldset>
      <div class="kb-field kb-field--wide">
        <div class="kb-actions">
          <button class="kb-btn kb-btn--primary" type="button">Guardar</button>
          <button class="kb-btn kb-btn--ghost" type="button">Limpiar</button>
        </div>
      </div>
    </div>
  </div>`;

const selectorKb = `
  <div class="kb-chips" role="radiogroup" aria-label="Filtro de categoría">
    <label class="kb-chipcheck"><input type="radio" checked><span>Todas</span></label>
    <label class="kb-chipcheck"><input type="radio" ><span>Cerveza</span></label>
    <label class="kb-chipcheck"><input type="radio" ><span>Trago</span></label>
    <label class="kb-chipcheck"><input type="radio" ><span>Bebida rápida</span></label>
  </div>
  <div class="kb-toolbar">
    <label class="kb-search">
      ${icono("buscar")}
      <span class="solo-lectores">Buscar</span>
      <input class="kb-input" type="search" placeholder="Buscar producto…" aria-label="Buscar producto">
    </label>
    <button class="kb-btn kb-btn--ghost" type="button">${icono("ajustes")} Filtros</button>
  </div>
  <div class="kb-tags">
    <span class="kb-tag">General</span>
    <span class="kb-tag" data-tono="secondary">Cerveza</span>
    <span class="kb-tag" data-tono="gold">Trago</span>
    <span class="kb-tag" data-tono="info">Caja 1</span>
    <span class="kb-tag" data-tono="orange">Sector</span>
    <span class="kb-tag" data-tono="danger">Observada</span>
  </div>
  <div class="kb-rowactions">
    <button class="kb-iconbtn kb-iconbtn--sm" type="button" aria-label="Editar">${icono("editar")}</button>
    <button class="kb-iconbtn kb-iconbtn--sm" type="button" aria-label="Ver detalle">${icono("ver")}</button>
    <button class="kb-iconbtn kb-iconbtn--sm kb-iconbtn--danger" type="button" aria-label="Eliminar">${icono("basura")}</button>
  </div>`;

const vacioKb = `
  <div class="kb-empty">
    ${icono("buscar")}
    <strong>Sin resultados</strong>
    <span>Prueba con otro nombre o limpia los filtros.</span>
  </div>`;

const tarjeta = `
  <div class="kb-card kb-card--tarjeta">
    <div class="kb-card__header">
      <div>
        <h3 class="kb-card__title">Mesa 12 · Segundo piso</h3>
        <p class="texto-muted">Mozo: Lucía Ramírez</p>
      </div>
      ${etiquetaEstado("en-proceso")}
    </div>
    <div class="kb-card__body">
      <p>6 cervezas artesanales y 5 daiquiris de uva.</p>
      <p class="num texto-derecha" style="font-size: var(--texto-xl); font-weight: 700;">S/ 168.00</p>
    </div>
    <div class="kb-card__footer">
      <button class="kb-btn kb-btn--outline" type="button">Editar</button>
      <button class="kb-btn kb-btn--primary" type="button">Continuar</button>
    </div>
  </div>`;

const tabla = `
  <div class="kb-toolbar">
    <label class="kb-search">
      ${icono("buscar")}
      <span class="solo-lectores">Buscar en la tabla</span>
      <input class="kb-input" type="search" placeholder="Buscar producto en la tabla…" aria-label="Buscar producto en la tabla">
    </label>
  </div>
  <div class="kb-tablewrap">
    <table class="kb-table kb-table--stack">
      <caption>Reporte de caja · Turno noche</caption>
      <thead>
        <tr>
          <th scope="col">Producto</th>
          <th scope="col" class="num">Inicial</th>
          <th scope="col" class="num">Vendido</th>
          <th scope="col" class="num">Merma</th>
          <th scope="col" class="num">Esperado</th>
          <th scope="col" class="num">Contado</th>
          <th scope="col" class="num">Diferencia</th>
          <th scope="col" class="num">Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td data-label="Producto">Cerveza artesanal</td>
          <td class="num" data-label="Inicial">48</td>
          <td class="num" data-label="Vendido">36</td>
          <td class="num" data-label="Merma">1</td>
          <td class="num" data-label="Esperado">11</td>
          <td class="num" data-label="Contado">11</td>
          <td class="num" data-label="Diferencia" data-signo="cero">0</td>
          <td data-label="Acciones"><div class="kb-rowactions">
            <button class="kb-iconbtn kb-iconbtn--sm" type="button" aria-label="Editar cerveza artesanal">${icono("editar")}</button>
            <button class="kb-iconbtn kb-iconbtn--sm kb-iconbtn--danger" type="button" aria-label="Eliminar cerveza artesanal">${icono("basura")}</button>
          </div></td>
        </tr>
        <tr>
          <td data-label="Producto">Daiquiri de uva</td>
          <td class="num" data-label="Inicial">30</td>
          <td class="num" data-label="Vendido">25</td>
          <td class="num" data-label="Merma">0</td>
          <td class="num" data-label="Esperado">5</td>
          <td class="num" data-label="Contado">4</td>
          <td class="num" data-label="Diferencia" data-signo="neg">−1</td>
          <td data-label="Acciones"><div class="kb-rowactions">
            <button class="kb-iconbtn kb-iconbtn--sm" type="button" aria-label="Editar daiquiri de uva">${icono("editar")}</button>
            <button class="kb-iconbtn kb-iconbtn--sm kb-iconbtn--danger" type="button" aria-label="Eliminar daiquiri de uva">${icono("basura")}</button>
          </div></td>
        </tr>
        <tr>
          <td data-label="Producto">Agua mineral</td>
          <td class="num" data-label="Inicial">24</td>
          <td class="num" data-label="Vendido">10</td>
          <td class="num" data-label="Merma">2</td>
          <td class="num" data-label="Esperado">12</td>
          <td class="num" data-label="Contado">13</td>
          <td class="num" data-label="Diferencia" data-signo="pos">+1</td>
          <td data-label="Acciones"><div class="kb-rowactions">
            <button class="kb-iconbtn kb-iconbtn--sm" type="button" aria-label="Editar agua mineral">${icono("editar")}</button>
            <button class="kb-iconbtn kb-iconbtn--sm kb-iconbtn--danger" type="button" aria-label="Eliminar agua mineral">${icono("basura")}</button>
          </div></td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td data-label="Producto">Total</td>
          <td class="num" data-label="Inicial">102</td>
          <td class="num" data-label="Vendido">71</td>
          <td class="num" data-label="Merma">3</td>
          <td class="num" data-label="Esperado">28</td>
          <td class="num" data-label="Contado">28</td>
          <td class="num" data-label="Diferencia" data-signo="cero">0</td>
          <td data-label="Acciones">—</td>
        </tr>
      </tfoot>
    </table>
  </div>`;

const accionesDemo = `
  <button class="kb-btn kb-btn--primary" type="button" data-abrir-modal="modal-demo">
    ${icono("campana")} Abrir modal
  </button>
  <button class="kb-btn kb-btn--secondary" type="button" data-aviso="exito">Aviso de éxito</button>
  <button class="kb-btn kb-btn--danger" type="button" data-aviso="error">Aviso de error</button>
  <button class="kb-btn kb-btn--outline" type="button" data-aviso="info">Aviso informativo</button>`;

const selectorYtema = `
  <div class="segmentado" role="group" aria-label="Periodo del ranking">
    <button class="segmentado__opcion" type="button" aria-pressed="true" data-demostracion>Semana</button>
    <button class="segmentado__opcion" type="button" aria-pressed="false" data-demostracion>Mes</button>
  </div>
  <div class="fila">
    <button class="kb-chip" type="button" aria-pressed="true" data-demostracion>${icono("check")} Cerveza</button>
    <button class="kb-chip" type="button" aria-pressed="false" data-demostracion>Trago</button>
    <button class="kb-chip" type="button" aria-pressed="false" data-demostracion>Bebida rápida</button>
  </div>
  <div class="fila">
    <span class="texto-muted">Interruptor de tema (el control real está en la cabecera):</span>
    <span class="kb-iconbtn" role="img" aria-label="Interruptor de tema de la muestra">
      ${icono("luna")}
      ${icono("sol")}
    </span>
  </div>`;

/* Componentes de tarjetas, KPIs, tablas y tickets (css/components.css). */
const nuevos = `
  <div class="kb-kpis">
    <div class="kb-kpi" data-tono="primary">
      <span class="kb-kpi__icon">${icono("capas")}</span>
      <span class="kb-kpi__label">Pedidos activos</span>
      <span class="kb-kpi__value">18</span>
      <span class="kb-kpi__delta" data-signo="pos">+4 hoy</span>
    </div>
    <div class="kb-kpi" data-tono="gold">
      <span class="kb-kpi__icon">${icono("moneda")}</span>
      <span class="kb-kpi__label">Total vendido</span>
      <span class="kb-kpi__value">S/ 2,480</span>
      <span class="kb-kpi__delta">42 cobros</span>
    </div>
    <div class="kb-kpi" data-tono="danger">
      <span class="kb-kpi__icon">${icono("alerta")}</span>
      <span class="kb-kpi__label">Faltantes</span>
      <span class="kb-kpi__value">-3</span>
      <span class="kb-kpi__delta" data-signo="neg">revisar caja</span>
    </div>
  </div>
  <div class="kb-card">
    <p class="kb-panel__title">Ventas por hora</p>
    <div class="kb-bar"><span class="kb-bar__label">20:00</span><div class="kb-bar__track"><span class="kb-bar__fill" style="--v:62%"></span></div><span class="kb-bar__val">S/ 620</span></div>
    <div class="kb-bar"><span class="kb-bar__label">21:00</span><div class="kb-bar__track"><span class="kb-bar__fill" style="--v:88%"></span></div><span class="kb-bar__val">S/ 880</span></div>
    <div class="kb-bar"><span class="kb-bar__label">22:00</span><div class="kb-bar__track"><span class="kb-bar__fill" style="--v:74%"></span></div><span class="kb-bar__val">S/ 740</span></div>
  </div>
  <div class="kb-card pila">
    <p class="kb-panel__title">Ticket de cola y total</p>
    <button class="kb-ticket" type="button">
      <span class="kb-ticket__mesa">12</span>
      <span><strong>Mesa 12 · Segundo piso</strong><br><small class="kb-sub">Cerveza · 6 ítems</small></span>
      <span class="kb-ticket__monto">S/ 168.00</span>
    </button>
    <p class="kb-total">S/ 168.00</p>
  </div>
  <div class="kb-admin" style="padding:0">
    <nav class="kb-sidebar" aria-label="Menú de muestra">
      <button class="kb-nav__item" type="button" aria-current="page">${icono("capas")} Dashboard</button>
      <button class="kb-nav__item" type="button">${icono("usuario")} Usuarios</button>
      <button class="kb-nav__item" type="button">${icono("moneda")} Cajas</button>
    </nav>
  </div>`;

/* Componentes de mesas, chips y estados (css/components.css). */
const skin = `
  <div class="kb-card pila">
    <p class="kb-section">Mapa de mesas<span class="kb-section__count">3 estados</span></p>
    <div class="kb-mesas">
      <button class="kb-mesa" type="button" data-estado="libre" aria-label="Mesa 1, libre">
        <span class="kb-mesa__num">1</span>
        <span class="kb-mesa__estado">Libre</span>
      </button>
      <button class="kb-mesa" type="button" data-estado="ocupada" aria-label="Mesa 2, ocupada, 2 pedidos activos">
        <span class="kb-mesa__num">2</span>
        <span class="kb-mesa__estado">Ocupada</span>
        <span class="kb-mesa__pedidos">2</span>
      </button>
      <button class="kb-mesa" type="button" data-estado="entregar" aria-label="Mesa 3, por entregar">
        <span class="kb-mesa__num">3</span>
        <span class="kb-mesa__estado">Entregar</span>
        <span class="kb-mesa__pedidos">1</span>
      </button>
    </div>
    <div class="kb-legend" aria-hidden="true">
      <span><i class="kb-dot" data-estado="libre"></i> Libre</span>
      <span><i class="kb-dot" data-estado="ocupada"></i> Ocupada</span>
      <span><i class="kb-dot" data-estado="entregar"></i> Entregar</span>
    </div>
  </div>

  <nav class="kb-tabs kb-tabs--demo" aria-label="Dock de navegación de ejemplo">
    <button class="kb-tab" type="button" aria-selected="true">
      ${icono("capas")}<span>Mesas</span>
    </button>
    <button class="kb-tab" type="button" aria-selected="false">
      ${icono("menu")}<span>Carta</span>
    </button>
    <button class="kb-tab" type="button" aria-selected="false">
      ${icono("reloj")}<span>Pedidos</span><span class="kb-tab__count">4</span>
    </button>
  </nav>

  <div class="kb-card pila">
    <p class="kb-section">Tarjeta de vidrio</p>
    <p class="texto-muted">Borde degradado, desenfoque de fondo y sombra suave.</p>
    <div class="fila">
      <span class="kb-chip">${icono("moneda")} Pendiente de cobro</span>
      <span class="kb-chip">${icono("llama")} En proceso</span>
    </div>
  </div>

  <div class="fila">
    <button class="kb-btn kb-btn--primary" type="button">${icono("check")} Confirmar</button>
    <button class="kb-btn" type="button">Secundario</button>
    <button class="kb-btn kb-btn--ghost" type="button">Fantasma</button>
    <button class="kb-btn kb-btn--danger" type="button">${icono("equis")} Cancelar</button>
    <button class="kb-btn" type="button" disabled>Deshabilitado</button>
  </div>

  <div class="kb-toast kb-toast--demo" role="status">
    ${icono("info")}
    <span>Pedido enviado a caja.</span>
  </div>`;

function paleta() {
  return `
    <div class="kb-palette">
      ${TOKENS.map(
        ([token, nombre]) => `
        <div class="kb-palette__item">
          <span class="kb-palette__color" style="background: var(--${token})" aria-hidden="true"></span>
          <span class="kb-palette__name"><strong>${nombre}</strong><code>--${token}</code></span>
        </div>`,
      ).join("")}
    </div>`;
}

function cifrasDatos() {
  return {
    usuarios: obtener("usuarios").filter((usuario) => usuario.activo).length,
    productos: obtener("productos").filter((producto) => producto.activo).length,
    mesas: obtener("mesas").length,
    pedidos: obtener("pedidos").length,
  };
}

function panelFechaDemo(admin) {
  const operacion = contextoOperacion();
  const fechas = fechasDisponiblesDemo();
  const opciones = fechas
    .map(
      (fecha) =>
        `<option value="${fecha}" ${
          fecha === operacion.fechaSimulada ? "selected" : ""
        }>${capitalizar(formatearFecha(fecha))}</option>`,
    )
    .join("");

  return `
    <div class="kb-panel-demo">
      <div class="kb-panel-demo__info">
        <p class="kb-panel-demo__title">${icono("reloj")} Fecha de operación</p>
        <p>
          Hoy es <strong>${operacion.diaReal}</strong>.
          ${
            operacion.simulada
              ? `Se usa la fecha simulada <strong>${capitalizar(formatearFecha(operacion.fecha))}</strong>.`
              : `Se usa la fecha real <strong>${capitalizar(formatearFecha(operacion.fecha))}</strong>.`
          }
        </p>
        <p class="texto-muted">
          La fecha simulada solo se activa cuando hoy no es viernes, sábado ni domingo.
        </p>
      </div>
      ${
        admin
          ? `<form class="kb-panel-demo__control" data-form-demo>
               <label class="kb-label" for="demo-fecha">Fecha simulada</label>
               <div class="kb-field kb-panel-demo__row">
                 <select class="kb-select" id="demo-fecha" name="fecha" required>
                   ${opciones}
                 </select>
                 <button class="kb-btn kb-btn--secondary" type="submit">
                   ${icono("check")} Aplicar
                 </button>
               </div>
               <button class="kb-btn kb-btn--ghost kb-btn--sm" type="button" data-demo-automatica>
                 Usar la más cercana automáticamente
               </button>
             </form>`
          : `<p class="etiqueta">${icono("candado")} Solo el administrador cambia la fecha simulada</p>`
      }
    </div>`;
}

function panelDatos() {
  const usuario = usuarioActual();
  const admin = usuario?.rol === "administrador";
  const cifras = cifrasDatos();

  return `
    <div class="kb-card kb-card--tarjeta">
      <div class="kb-card__body kb-panel-data">
        <div class="kb-panel-data__stats">
          <div class="kb-kpi" data-tono="primary"><strong data-cifra="usuarios">${cifras.usuarios}</strong><span>Usuarios activos</span></div>
          <div class="kb-kpi" data-tono="gold"><strong data-cifra="productos">${cifras.productos}</strong><span>Productos activos</span></div>
          <div class="kb-kpi" data-tono="secondary"><strong data-cifra="mesas">${cifras.mesas}</strong><span>Mesas</span></div>
          <div class="kb-kpi" data-tono="info"><strong data-cifra="pedidos">${cifras.pedidos}</strong><span>Pedidos de ejemplo</span></div>
        </div>
        ${panelFechaDemo(admin)}
        <div class="kb-panel-data__footer">
          <p id="datos-sincronizacion">Datos cargados desde /data y guardados en este navegador.</p>
          ${
            admin
              ? `<button class="kb-btn kb-btn--danger" type="button" data-abrir-modal="modal-reset">
                   ${icono("basura")} Restablecer datos de demostración
                 </button>`
              : `<span class="etiqueta">${icono("candado")} Solo el administrador puede restablecer</span>`
          }
        </div>
      </div>
    </div>`;
}

export function render() {
  const operacion = contextoOperacion();
  return `
    ${cabeceraApp("Catálogo de componentes", usuarioActual())}
    <div class="app kb-app">
      <main class="contenido" id="contenido">
        <div class="contenido__cabeza">
          <h1 class="contenido__titulo kb-title">Catálogo de componentes</h1>
          <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(operacion.fecha))}</strong> ${formatearFechaSinDia(operacion.fecha)}</p>
          <p class="contenido__bajada kb-sub">
            Base visual del sistema Kokobombo Tarapoto. Cada componente se muestra
            en modo claro y oscuro al mismo tiempo; el interruptor de la cabecera
            cambia toda la aplicación sin recargar.
          </p>
        </div>

        ${seccion("Paleta y tokens", "Colores, tipografía y superficies de diseno.md §3.", muestras(paleta(), { columna: true }))}
        ${seccion("Botones", "Primario, secundario, peligro, fantasma, contorno e icono.", muestras(botones))}
        ${seccion("Etiquetas de estado", "Siempre color + icono + texto.", muestras(etiquetas))}
        ${seccion("Skin Selva Neón", "Mesas redondas, dock inferior, tarjeta de vidrio, botones y aviso.", muestras(skin))}
        ${seccion("Skin v2 · KPIs, barras, tickets y panel lateral", "Cifras con degradado, gráficos CSS, ticket de cola, total grande y navegación lateral.", muestras(nuevos, { columna: true, ancha: true }))}
        ${seccion("Campos y formulario", "Campo, select, textarea, chips, interruptor, ayuda, error y acciones.", muestras(campos, { columna: true, ancha: true }))}
        ${seccion("Búsqueda, etiquetas y acciones por fila", "Toolbar con buscador, etiquetas de color y acciones de fila.", muestras(selectorKb, { columna: true }))}
        ${seccion("Tarjeta", "Contenedor con cabecera, cuerpo y acciones.", muestras(tarjeta, { columna: true }))}
        ${seccion("Tabla responsiva", "A 1280 px se ve completa; a 390 px cada fila es una tarjeta.", muestras(tabla, { columna: true, ancha: true }))}
        ${seccion("Estado vacío", "Icono, título y una frase para tablas o listas sin datos.", muestras(vacioKb))}
        ${seccion("Avisos y modal", "Prueba los componentes interactivos.", muestras(accionesDemo))}
        ${seccion("Selector, chips e interruptor de tema", "Controles de filtro y cambio de tema.", muestras(selectorYtema))}
        ${seccion("Datos de demostración", "Los cambios se guardan en el navegador y se sincronizan entre pestañas.", panelDatos())}
      </main>
    </div>

    <div class="modal" id="modal-demo" role="dialog" aria-modal="true"
         aria-labelledby="modal-demo-titulo" hidden>
      <div class="modal__dialogo">
        <div class="modal__cabecera">
          <div>
            <h2 id="modal-demo-titulo">Pedido confirmado</h2>
            <p class="texto-muted">Mesa 12 · Segundo piso</p>
          </div>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" type="button" data-cerrar-modal
                  aria-label="Cerrar">${icono("equis")}</button>
        </div>
        <div class="modal__cuerpo pila">
          <p>El pedido se envió a la caja de cerveza y a la caja de tragos.</p>
          <div class="fila">
            ${etiquetaEstado("pendiente-cobro")}
            <span class="num" style="font-size: var(--texto-total); font-weight: 700; margin-left: auto;">S/ 168.00</span>
          </div>
        </div>
        <div class="modal__pie">
          <button class="kb-btn kb-btn--outline" type="button" data-cerrar-modal>Editar</button>
          <button class="kb-btn kb-btn--primary" type="button" data-cerrar-modal data-foco-inicial>
            Volver a mi pantalla
          </button>
        </div>
      </div>
    </div>

    <div class="modal" id="modal-reset" role="dialog" aria-modal="true"
         aria-labelledby="modal-reset-titulo" hidden>
      <div class="modal__dialogo">
        <div class="modal__cabecera">
          <div>
            <h2 id="modal-reset-titulo">Restablecer datos de demostración</h2>
            <p class="texto-muted">Se descartarán los cambios guardados en este navegador.</p>
          </div>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" type="button" data-cerrar-modal
                  aria-label="Cerrar">${icono("equis")}</button>
        </div>
        <div class="modal__cuerpo">
          <p>Los usuarios, productos, pedidos y turnos volverán al JSON original. Esta acción no se puede deshacer.</p>
        </div>
        <div class="modal__pie">
          <button class="kb-btn kb-btn--outline" type="button" data-cerrar-modal data-foco-inicial>Cancelar</button>
          <button class="kb-btn kb-btn--danger" type="button" data-confirmar-reset>
            ${icono("basura")} Sí, restablecer
          </button>
        </div>
      </div>
    </div>`;
}

export function montar(raiz) {
  raiz.querySelectorAll("[data-aviso]").forEach((boton) => {
    boton.addEventListener("click", () => {
      const tipo = boton.dataset.aviso;
      const mensajes = {
        exito: "El cobro se confirmó correctamente.",
        error: "No se pudo guardar la merma. Intenta otra vez.",
        info: "Los datos se sincronizan entre las pestañas abiertas.",
      };
      aviso(mensajes[tipo], { tipo });
    });
  });

  // Selectores de demostración: alternan su propio estado.
  raiz.querySelectorAll("[data-demostracion]").forEach((boton) => {
    boton.addEventListener("click", () => {
      if (boton.classList.contains("segmentado__opcion")) {
        boton
          .closest(".segmentado")
          .querySelectorAll(".segmentado__opcion")
          .forEach((otro) => otro.setAttribute("aria-pressed", "false"));
        boton.setAttribute("aria-pressed", "true");
      } else {
        const activo = boton.getAttribute("aria-pressed") === "true";
        boton.setAttribute("aria-pressed", String(!activo));
      }
    });
  });

  // Panel de datos: refleja cambios locales y de otras pestañas.
  const estado = raiz.querySelector("#datos-sincronizacion");
  const actualizarCifras = () => {
    const cifras = cifrasDatos();
    for (const [clave, valor] of Object.entries(cifras)) {
      const nodo = raiz.querySelector(`[data-cifra="${clave}"]`);
      if (nodo) nodo.textContent = String(valor);
    }
    if (estado) {
      estado.textContent = `Datos sincronizados a las ${new Date().toLocaleTimeString("es-PE")}.`;
    }
  };

  const desuscribir = alCambiarDatos(actualizarCifras);

  raiz.querySelector("[data-form-demo]")?.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const fecha = formulario.elements.fecha.value;
    if (!fecha) return;
    transaccion((datos) => {
      datos.config.fechaSimulada = fecha;
    });
    aviso("Fecha simulada actualizada.", { tipo: "exito" });
    recargarRuta();
  });

  raiz.querySelector("[data-demo-automatica]")?.addEventListener("click", () => {
    transaccion((datos) => {
      datos.config.fechaSimulada = null;
    });
    aviso("Fecha simulada recalculada automáticamente.", { tipo: "info" });
    recargarRuta();
  });

  raiz.querySelector("[data-confirmar-reset]")?.addEventListener("click", () => {
    restablecerDatos();
    cerrarModal(raiz.querySelector("#modal-reset"));
    actualizarCifras();
    aviso("Datos de demostración restablecidos.", { tipo: "exito" });
  });

  return desuscribir;
}