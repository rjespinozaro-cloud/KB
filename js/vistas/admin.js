/**
 * Vista de Administrador (Fase 6).
 *
 * Menú lateral (escritorio) con 10 secciones:
 *   1. Dashboard       — cifras clave, ventas por hora/sector/caja, ranking.
 *   2. Sectores y mesas — listado y conteo de mesas por sector.
 *   3. Usuarios        — listado, activar/desactivar.
 *   4. Cajas           — categorías, sectores y barras disponibles (varias).
 *   5. Barras          — aforo: cajas máximas, atención y bartenders.
 *   6. Productos       — mínimos/máximos de almacén y de caja/barra.
 *   7. Programación    — mozos, barras y sectores por fecha.
 *   8. Mermas          — listado y confirmación de mermas pendientes.
 *   9. Reportes        — conciliación por producto (inicial → vendido → merma → sobrante).
 *  10. Configuración   — nombre del negocio, días de operación.
 *
 * Toda la regla vive en /js/reglas; esta vista solo pinta y llama a datos.js.
 * Respeta diseno.md: modo claro/oscuro, estados con color+icono+texto, sin
 * dependencias externas (gráficos con SVG/CSS puro).
 */

import { cabeceraApp, aviso, chipsHtml } from "../core/componentes.js";
import { escaparHtml } from "../core/componentes.js";
import {
  obtener, guardarColeccion, transaccion, nuevoId,
} from "../core/datos.js";
import {
  usuarioActual, cerrarSesion,
} from "../core/sesion.js";
import { puedeAcceder, NOMBRE_ROL } from "../core/permisos.js";
import { contextoOperacion } from "../core/operacion.js";
import {
  formatearMoneda, formatearFecha, formatearHora, capitalizar,
  formatearFechaDia, formatearFechaSinDia,
} from "../core/formatos.js";
import { estaCobrado } from "../reglas/estados.js";
import { conciliarProducto, diferenciaSobrante } from "../reglas/conciliacion.js";
import { stockDe, ubicacionDeMerma } from "../reglas/inventario.js";
import {
  cajasAsignadas,
  validarCajaBarra,
  validarMiembrosBarra,
  validarPersonalBarra,
} from "../reglas/barras.js";
import { fechasProgramadas } from "../reglas/fechas.js";
import { icono } from "../core/iconos.js";

export function render() {
  const usuario = usuarioActual();
  return `
    ${cabeceraApp("Administrador", usuario, { notificaciones: true })}
    <div class="app kb-app admin kb-admin">
      <nav class="kb-sidebar kb-sidebar" aria-label="Menú de administración">
        ${SECCIONES.map((s) => `
          <button class="kb-nav__item kb-nav__item ${s.id === "dashboard" ? "kb-nav__item--active" : ""}"
                  data-seccion="${s.id}" type="button" role="tab"
                  aria-current="${s.id === "dashboard" ? "page" : "false"}"
                  aria-selected="${s.id === "dashboard" ? "true" : "false"}">
            ${icono(s.icono, "kb-nav__icon")} <span>${escaparHtml(s.titulo)}</span>
          </button>`).join("")}
        <div class="kb-sidebar__footer">
          <button class="kb-btn kb-btn--ghost kb-btn--legacy kb-sidebar__close" type="button"
                  data-accion="cerrar-sesion" aria-label="Cerrar sesión">
            ${icono("salir")} <span>Cerrar sesión</span>
          </button>
        </div>
      </nav>
      <main class="kb-admin__content" id="admin-contenido">
        ${seccionDashboard()}
      </main>
    </div>`;
}

const SECCIONES = [
  { id: "dashboard", titulo: "Dashboard", icono: "capas" },
  { id: "sectores", titulo: "Sectores y mesas", icono: "cuadricula" },
  { id: "usuarios", titulo: "Usuarios", icono: "usuario" },
  { id: "cajas", titulo: "Cajas", icono: "moneda" },
  { id: "barras", titulo: "Barras", icono: "copa" },
  { id: "productos", titulo: "Productos", icono: "lista" },
  { id: "programacion", titulo: "Programación", icono: "reloj" },
  { id: "mermas", titulo: "Mermas", icono: "alerta" },
  { id: "reportes", titulo: "Reportes", icono: "doble-check" },
  { id: "configuracion", titulo: "Configuración", icono: "paleta" },
];

const ROLES = Object.keys(NOMBRE_ROL);
const NOMBRE_TIPO_BARRA = {
  bartender: "Bartender",
  atencion_barra: "Atención en barra",
  mixta: "Bartender + atención",
};
let filtroMermas = "todas";

function opcionesHtml(lista, seleccionados = [], { valor = "id", etiqueta = "nombre" } = {}) {
  const set = new Set(seleccionados || []);
  return lista.map((item) => {
    const v = item[valor];
    return `<option value="${escaparHtml(v)}" ${set.has(v) ? "selected" : ""}>${escaparHtml(item[etiqueta] ?? v)}</option>`;
  }).join("");
}

function listaIds(control) {
  if (!control) return [];
  if (control.matches?.("select")) {
    return [...(control.selectedOptions || [])].map((o) => o.value).filter(Boolean);
  }
  return [...control.querySelectorAll("input[type='checkbox']:checked, input[type='radio']:checked")]
    .map((input) => input.value)
    .filter(Boolean);
}

function slug(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "nuevo";
}

function seccionDashboard() {
  const op = contextoOperacion();
  const pedidos = obtener("pedidos");
  const subpedidos = obtener("subpedidos");
  const cobros = obtener("cobros");
  const mermas = obtener("mermas");
  const cajas = obtener("cajas");
  const productos = obtener("productos");

  // Filtrar por fecha de operación (los timestamps usan fecha de operación)
  const fechaOp = op.fecha;
  const cobrosDelDia = cobros.filter(c => c.hora?.startsWith(fechaOp));
  const mermasDelDia = mermas.filter(m => m.fecha?.startsWith(fechaOp));
  const subpedidosDelDia = subpedidos.filter(s => s.creadoEn?.startsWith(fechaOp));

  const pedidosActivos = pedidos.filter((p) => p.estado !== "entregado" && p.estado !== "cancelado").length;
  const totalVendido = cobrosDelDia.reduce((s, c) => s + Number(c.monto || 0), 0);
  const ticketPromedio = cobrosDelDia.length ? totalVendido / cobrosDelDia.length : 0;
  const totalMermas = mermasDelDia.reduce((s, m) => s + Number(m.cantidad || 0), 0);

  const ventasPorHora = {};
  for (const cobro of cobrosDelDia) {
    const hora = new Date(cobro.hora).getHours();
    ventasPorHora[hora] = (ventasPorHora[hora] || 0) + Number(cobro.monto || 0);
  }
  const horas = Object.keys(ventasPorHora).sort((a, b) => Number(a) - Number(b));
  const maxVentaHora = horas.length ? Math.max(...horas.map((h) => ventasPorHora[h])) : 1;

  const ventasPorCaja = {};
  for (const cobro of cobrosDelDia) {
    ventasPorCaja[cobro.cajaId] = (ventasPorCaja[cobro.cajaId] || 0) + Number(cobro.monto || 0);
  }
  const maxVentaCaja = Math.max(1, ...Object.values(ventasPorCaja));

  const sectores = obtener("sectores");
  const pedidoPorId = new Map(pedidos.map((p) => [p.id, p]));
  const ventasPorSector = {};
  for (const sub of subpedidosDelDia) {
    if (!estaCobrado(sub.estado)) continue;
    const pedido = pedidoPorId.get(sub.pedidoId);
    const sectorId = pedido?.sectorId || sub.sectorId || "sin-sector";
    ventasPorSector[sectorId] = (ventasPorSector[sectorId] || 0) + Number(sub.monto || 0);
  }
  const maxVentaSector = Math.max(1, ...Object.values(ventasPorSector));

  const ranking = {};
  for (const sub of subpedidosDelDia) {
    if (sub.estado === "cancelado") continue;
    for (const item of sub.items || []) {
      ranking[item.productoId] = (ranking[item.productoId] || 0) + Number(item.cantidad || 0);
    }
  }
  const topProductos = Object.entries(ranking)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([productoId, cantidad]) => {
      const p = productos.find((x) => x.id === productoId) || {};
      return { nombre: p.nombre || productoId, cantidad };
    });
  const maxRanking = Math.max(1, ...topProductos.map((p) => p.cantidad));

  const kpis = [
    { tono: "primary", icono: "capas", etiqueta: "Pedidos activos", valor: pedidosActivos, delta: "en curso ahora" },
    { tono: "gold", icono: "moneda", etiqueta: "Total vendido", valor: formatearMoneda(totalVendido), delta: `${cobrosDelDia.length} cobros del día` },
    { tono: "secondary", icono: "tarjeta", etiqueta: "Ticket promedio", valor: formatearMoneda(ticketPromedio), delta: "por cobro" },
    { tono: "danger", icono: "alerta", etiqueta: "Unidades en merma", valor: totalMermas, delta: mermasDelDia.length ? `${mermasDelDia.length} registros` : "sin mermas" },
  ];

  return `
    <section class="kb-admin__section kb-admin__dashboard" id="seccion-dashboard">
      <h2 class="kb-title">Dashboard</h2>
      <p class="kb-sub">${capitalizar(formatearFechaDia(op.fecha))} · ${formatearFechaSinDia(op.fecha)}</p>

      <div class="kb-kpis kb-kpis">
        ${kpis.map((kpi, i) => `
          <div class="kb-kpi kb-reveal kb-kpi" data-tono="${kpi.tono}" style="--i:${i}">
            <span class="kb-kpi__icon kb-kpi__icon">${icono(kpi.icono)}</span>
            <span class="kb-kpi__label kb-kpi__label">${escaparHtml(kpi.etiqueta)}</span>
            <span class="kb-kpi__value kb-kpi__value">${kpi.valor}</span>
            <span class="kb-kpi__delta" data-signo="${kpi.tono === "danger" ? "neg" : kpi.tono === "secondary" ? "pos" : ""}">${escaparHtml(kpi.delta)}</span>
          </div>`).join("")}
      </div>

      <div class="kb-admin__charts">
        <div class="kb-admin__chart kb-card kb-reveal" style="--i:4">
          <h3 class="kb-panel__title kb-panel__title">Ventas por hora</h3>
          <div class="kb-admin__bars">
            ${horas.map((h) => {
              const valor = ventasPorHora[h];
              const porcentaje = maxVentaHora ? (valor / maxVentaHora) * 100 : 0;
              return `<div class="kb-bar kb-bar">
                <span class="kb-bar__label kb-admin__bar-time" title="${h}:00">${h}:00</span>
                <div class="kb-bar__track kb-bar__track">
                  <span class="kb-bar__fill kb-bar__fill" style="--v:${porcentaje}%"></span>
                </div>
                <span class="kb-bar__val kb-bar__val">${formatearMoneda(valor)}</span>
              </div>`;
            }).join("") || '<p class="kb-sub">Sin ventas registradas para la fecha de operación.</p>'}
          </div>
        </div>

        <div class="kb-admin__chart kb-card kb-reveal" style="--i:5">
          <h3 class="kb-panel__title kb-panel__title">Ventas por caja</h3>
          <div class="kb-admin__bars">
            ${cajas.map((caja) => {
              const monto = ventasPorCaja[caja.id] || 0;
              const porcentaje = (monto / maxVentaCaja) * 100;
              return `<div class="kb-bar kb-bar">
                <span class="kb-bar__label kb-admin__bar-time" title="${escaparHtml(caja.nombre)}">${escaparHtml(caja.nombre)}</span>
                <div class="kb-bar__track kb-bar__track">
                  <span class="kb-bar__fill kb-bar__fill" style="--v:${porcentaje}%"></span>
                </div>
                <span class="kb-bar__val kb-bar__val">${formatearMoneda(monto)}</span>
              </div>`;
            }).join("")}
          </div>
        </div>

        <div class="kb-admin__chart kb-card kb-reveal" style="--i:6">
          <h3 class="kb-panel__title kb-panel__title">Ventas por sector</h3>
          <div class="kb-admin__bars">
            ${sectores.map((sector) => {
              const monto = ventasPorSector[sector.id] || 0;
              const porcentaje = (monto / maxVentaSector) * 100;
              return `<div class="kb-bar kb-bar">
                <span class="kb-bar__label kb-admin__bar-time" title="${escaparHtml(sector.nombre)}">${escaparHtml(sector.nombre)}</span>
                <div class="kb-bar__track kb-bar__track">
                  <span class="kb-bar__fill kb-bar__fill" style="--v:${porcentaje}%"></span>
                </div>
                <span class="kb-bar__val kb-bar__val">${formatearMoneda(monto)}</span>
              </div>`;
            }).join("")}
          </div>
        </div>

        <div class="kb-admin__chart kb-admin__chart--ranking kb-card kb-reveal" style="--i:7">
          <h3 class="kb-panel__title kb-panel__title">Ranking de productos</h3>
          <div class="kb-admin__bars">
            ${topProductos.map((p) => {
              const porcentaje = (p.cantidad / maxRanking) * 100;
              return `<div class="kb-bar kb-bar">
                <span class="kb-bar__label kb-admin__bar-time" title="${escaparHtml(p.nombre)}">${escaparHtml(p.nombre)}</span>
                <div class="kb-bar__track kb-bar__track">
                  <span class="kb-bar__fill kb-bar__fill" style="--v:${porcentaje}%"></span>
                </div>
                <span class="kb-bar__val kb-bar__val">${p.cantidad}</span>
              </div>`;
            }).join("") || '<p class="kb-sub">Sin productos vendidos todavía.</p>'}
          </div>
        </div>
      </div>
    </section>`;
}

function seccionSectores() {
  const sectores = obtener("sectores");
  const mesas = obtener("mesas");
  const mesasPorSector = {};
  for (const m of mesas) {
    mesasPorSector[m.sectorId] = (mesasPorSector[m.sectorId] || 0) + 1;
  }
  return `
    <section class="kb-admin__section" id="seccion-sectores">
      <h2 class="kb-title">Sectores y mesas</h2>
      <p class="kb-sub">Sectores del local y cuántas mesas tiene cada uno.</p>

      <div class="kb-card">
        <p class="kb-panel__title">Nuevo sector</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="sec-nombre">Nombre del sector</label>
            <input type="text" class="kb-input" id="sec-nombre" placeholder="Ej. Terraza">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="sec-mesas">Cantidad de mesas</label>
            <input type="number" class="kb-input" id="sec-mesas" min="0" max="60" value="4">
            <p class="kb-hint">Entre 0 y 60 mesas.</p>
          </div>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="crear-sector">Crear sector y mesas</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-sectores">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-sectores" data-filtro-tabla="#tabla-sectores" placeholder="Buscar sector…">
        </label>
      </div>
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-sectores">
        <thead>
          <tr>
            <th>Sector</th><th class="num">Mesas</th><th>Estado</th>
          </tr>
        </thead>
        <tbody>
          ${sectores.map((s) => {
            const total = mesasPorSector[s.id] || 0;
            const ocupadas = (mesas.filter((m) => m.sectorId === s.id && m.estado === "ocupada")).length;
            return `
              <tr>
                <td data-label="Sector">${escaparHtml(s.nombre)}</td>
                <td class="num" data-label="Mesas">${total}</td>
                <td data-label="Estado">${ocupadas > 0 ? `${ocupadas} ocupada${ocupadas > 1 ? "s" : ""}` : "Libre"}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>
      ${sectores.length ? "" : `<div class="kb-empty">${icono("cuadricula")}<strong>Sin sectores</strong><span>Crea el primer sector para empezar.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otro nombre de sector.</span></div>
    </section>`;
}

function seccionUsuarios() {
  const usuarios = obtener("usuarios");
  const sectores = obtener("sectores");
  const cajas = obtener("cajas");
  const barras = obtener("barras");
  return `
    <section class="kb-admin__section" id="seccion-usuarios">
      <h2 class="kb-title">Usuarios</h2>
      <p class="kb-sub">Crea, edita, asigna y desactiva usuarios de todos los roles.</p>

      <input type="hidden" id="usr-id" value="">
      <div class="kb-card">
        <p class="kb-panel__title">Datos del usuario</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="usr-nombre">Nombre</label>
            <input type="text" class="kb-input" id="usr-nombre" placeholder="Nombre y apellido">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="usr-usuario">Usuario</label>
            <input type="text" class="kb-input" id="usr-usuario" placeholder="Ej. mozo5" autocapitalize="none">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="usr-clave">Contraseña</label>
            <input type="text" class="kb-input" id="usr-clave" value="1234">
            <p class="kb-hint">Se usa para iniciar sesión en la demo.</p>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="usr-rol">Rol</label>
            <select class="kb-select" id="usr-rol">
              ${ROLES.map((rol) => `<option value="${rol}">${escaparHtml(NOMBRE_ROL[rol])}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="usr-sector">Sector (mozo)</label>
            <select class="kb-select" id="usr-sector">
              <option value="">— Sin asignar —</option>
              ${opcionesHtml(sectores)}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="usr-caja">Caja (cajero)</label>
            <select class="kb-select" id="usr-caja">
              <option value="">— Sin asignar —</option>
              ${opcionesHtml(cajas)}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="usr-barra">Barra</label>
            <select class="kb-select" id="usr-barra">
              <option value="">— Sin asignar —</option>
              ${opcionesHtml(barras)}
            </select>
          </div>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="guardar-usuario">Guardar usuario</button>
              <button class="kb-btn kb-btn--ghost" type="button" data-accion="limpiar-usuario">Limpiar formulario</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-usuarios">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-usuarios" data-filtro-tabla="#tabla-usuarios" placeholder="Buscar usuario, rol o asignación…">
        </label>
      </div>
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-usuarios">
        <thead>
          <tr>
            <th>Usuario</th><th>Nombre</th><th>Rol</th><th>Asignación</th><th>Activo</th><th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${usuarios.map((u) => {
            const asignacion = u.cajaId
              ? (cajas.find((c) => c.id === u.cajaId)?.nombre || u.cajaId)
              : u.barraId
                ? (barras.find((b) => b.id === u.barraId)?.nombre || u.barraId)
                : (u.sectorIds || []).map((id) => sectores.find((s) => s.id === id)?.nombre || id).join(", ");
            return `
              <tr>
                <td data-label="Usuario">${escaparHtml(u.usuario)}</td>
                <td data-label="Nombre">${escaparHtml(u.nombre)}</td>
                <td data-label="Rol">${escaparHtml(NOMBRE_ROL[u.rol] || u.rol)}</td>
                <td data-label="Asignación">${escaparHtml(asignacion || "—")}</td>
                <td data-label="Activo">
                  <label class="kb-switch">
                    <input type="checkbox" data-accion="toggle-usuario" data-usuario-id="${u.id}"
                           aria-label="${u.activo ? "Desactivar" : "Activar"} ${escaparHtml(u.nombre)}" ${u.activo ? "checked" : ""}>
                    <span>${u.activo ? "Activo" : "Inactivo"}</span>
                  </label>
                </td>
                <td data-label="Acciones">
                  <div class="kb-rowactions">
                    <button class="kb-iconbtn kb-iconbtn--sm" type="button" title="Editar usuario"
                            aria-label="Editar ${escaparHtml(u.nombre)}"
                            data-accion="editar-usuario" data-usuario-id="${u.id}">${icono("editar")}</button>
                  </div>
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>
      ${usuarios.length ? "" : `<div class="kb-empty">${icono("usuario")}<strong>Sin usuarios</strong><span>Crea el primer usuario con el formulario de arriba.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otro nombre o rol.</span></div>
    </section>`;
}

function seccionCajas() {
  const cajas = obtener("cajas");
  const categorias = obtener("categorias");
  const barras = obtener("barras");
  const sectores = obtener("sectores");
  const cobros = obtener("cobros");
  const turnos = obtener("turnos");
  const op = contextoOperacion();
  return `
    <section class="kb-admin__section" id="seccion-cajas">
      <h2 class="kb-title">Cajas</h2>
      <p class="kb-sub">Cajas de cobro, categorías que atienden, sectores y barras disponibles.</p>

      <input type="hidden" id="caja-id" value="">
      <div class="kb-card">
        <p class="kb-panel__title">Datos de la caja</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="caja-nombre">Nombre de la caja</label>
            <input type="text" class="kb-input" id="caja-nombre" placeholder="Ej. Caja 3 · Cerveza">
          </div>
          <fieldset class="kb-field kb-field--wide">
            <legend class="kb-label">Categorías que atiende</legend>
            <div class="kb-chips" id="caja-categorias">${chipsHtml(categorias)}</div>
          </fieldset>
          <fieldset class="kb-field kb-field--wide">
            <legend class="kb-label">Barras disponibles</legend>
            <div class="kb-chips" id="caja-barras">${chipsHtml(barras)}</div>
            <p class="kb-hint">La primera barra marcada es el destino de los pedidos; las demás quedan como respaldo de atención de esta caja.</p>
          </fieldset>
          <fieldset class="kb-field kb-field--wide">
            <legend class="kb-label">Sectores asignados</legend>
            <div class="kb-chips" id="caja-sectores">${chipsHtml(sectores)}</div>
          </fieldset>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="guardar-caja">Guardar caja</button>
              <button class="kb-btn kb-btn--ghost" type="button" data-accion="limpiar-caja">Limpiar formulario</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-cajas">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-cajas" data-filtro-tabla="#tabla-cajas" placeholder="Buscar caja, categoría o sector…">
        </label>
      </div>
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-cajas">
        <thead>
          <tr>
            <th>Caja</th><th>Categorías</th><th>Sectores</th><th>Barras disponibles</th><th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${cajas.map((caja) => {
            const cats = (caja.categoriaIds || []).map((cid) => {
              const c = categorias.find((x) => x.id === cid);
              return c ? c.nombre : cid;
            });
            const secs = (caja.sectorIds || []).map((sid) => {
              const s = sectores.find((x) => x.id === sid);
              return s ? s.nombre : sid;
            });
            const idsBarras = caja.barraIds?.length ? caja.barraIds : (caja.barraId ? [caja.barraId] : []);
            const barrasDeCaja = idsBarras.map((id) => barras.find((b) => b.id === id)?.nombre || id);
            return `
              <tr>
                <td data-label="Caja">${escaparHtml(caja.nombre)}</td>
                <td data-label="Categorías"><div class="kb-tags">${cats.map((nombre) => `<span class="kb-tag" data-tono="secondary">${escaparHtml(nombre)}</span>`).join("") || "—"}</div></td>
                <td data-label="Sectores"><div class="kb-tags">${secs.map((nombre) => `<span class="kb-tag" data-tono="info">${escaparHtml(nombre)}</span>`).join("") || "—"}</div></td>
                <td data-label="Barras disponibles"><div class="kb-tags">${barrasDeCaja.map((nombre, i) => `<span class="kb-tag"${i === 0 ? "" : ` data-tono="secondary"`}>${i === 0 ? "Destino: " : ""}${escaparHtml(nombre)}</span>`).join("") || "—"}</div></td>
                <td data-label="Acciones">
                  <div class="kb-rowactions">
                    <button class="kb-iconbtn kb-iconbtn--sm" type="button" title="Editar caja"
                            aria-label="Editar ${escaparHtml(caja.nombre)}"
                            data-accion="editar-caja" data-caja-id="${caja.id}">${icono("editar")}</button>
                  </div>
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>
      ${cajas.length ? "" : `<div class="kb-empty">${icono("moneda")}<strong>Sin cajas</strong><span>Crea la primera caja para cobrar pedidos.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otro nombre de caja.</span></div>

      <h3 class="kb-admin__subtitle">Control de caja</h3>
      <p class="kb-sub">Monto total por caja según el sistema para la fecha de operación.</p>
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-control-caja">
        <thead>
          <tr><th>Caja</th><th>Turno</th><th class="num">Cobros</th><th class="num">POS</th><th class="num">Efectivo</th><th class="num">Total del sistema</th></tr>
        </thead>
        <tbody>
          ${cajas.map((caja) => {
            const cobrosCaja = cobros.filter(
              (c) => c.cajaId === caja.id && c.hora?.startsWith(op.fecha),
            );
            const pos = cobrosCaja.reduce((s, c) => s + (
              c.montoPos != null ? Number(c.montoPos) : (c.metodo === "POS" ? Number(c.monto || 0) : 0)
            ), 0);
            const efectivo = cobrosCaja.reduce((s, c) => s + (
              c.montoEfectivo != null ? Number(c.montoEfectivo) : (c.metodo === "efectivo" ? Number(c.monto || 0) : 0)
            ), 0);
            const turno = turnos.find((t) => t.cajaId === caja.id && t.fecha === op.fecha);
            return `<tr>
              <td data-label="Caja">${escaparHtml(caja.nombre)}</td>
              <td data-label="Turno">${turno ? (turno.estado === "abierto" ? "Abierto" : "Cerrado") : "Sin turno"}</td>
              <td class="num" data-label="Cobros">${cobrosCaja.length}</td>
              <td class="num" data-label="POS">${formatearMoneda(pos)}</td>
              <td class="num" data-label="Efectivo">${formatearMoneda(efectivo)}</td>
              <td class="num" data-label="Total del sistema">${formatearMoneda(pos + efectivo)}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table></div>
    </section>`;
}

function seccionBarras() {
  const barras = obtener("barras");
  const cajas = obtener("cajas");
  const sectores = obtener("sectores");
  const usuarios = obtener("usuarios");
  return `
    <section class="kb-admin__section" id="seccion-barras">
      <h2 class="kb-title">Barras</h2>
      <p class="kb-sub">Configura cada barra del local: cajas que puede atender, aforo de atención y de bartenders, caja vinculada y sectores.</p>

      <input type="hidden" id="barra-id" value="">
      <div class="kb-card">
        <p class="kb-panel__title">Datos de la barra</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="barra-nombre">Nombre de la barra</label>
            <input type="text" class="kb-input" id="barra-nombre" placeholder="Ej. Barra de tragos">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="barra-tipo">Tipo de barra</label>
            <select class="kb-select" id="barra-tipo">
              <option value="bartender">Solo bartender (preparación)</option>
              <option value="atencion_barra">Solo atención en barra</option>
              <option value="mixta">Bartender + atención en barra</option>
            </select>
            <p class="kb-hint">El tipo describe el servicio principal; los límites de abajo permiten 0 para deshabilitar un rol.</p>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="barra-caja">Caja vinculada</label>
            <select class="kb-select" id="barra-caja">
              <option value="">— Sin caja —</option>
              ${opcionesHtml(cajas)}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="barra-cajas-max">Cajas máximas</label>
            <input type="number" class="kb-input" id="barra-cajas-max" min="1" max="20" value="1">
            <p class="kb-hint">Cuántas cajas pueden despachar pedidos en esta barra.</p>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="barra-personal-atencion">Máximo de atención en barra</label>
            <input type="number" class="kb-input" id="barra-personal-atencion" min="0" max="20" value="2">
            <p class="kb-hint">Personas que atienden mesas desde esta barra al mismo tiempo.</p>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="barra-max-bartender">Máximo de bartenders</label>
            <input type="number" class="kb-input" id="barra-max-bartender" min="0" max="20" value="2">
            <p class="kb-hint">Personas que preparan detrás de la barra al mismo tiempo.</p>
          </div>
          <fieldset class="kb-field kb-field--wide">
            <legend class="kb-label">Sectores atendidos</legend>
            <div class="kb-chips" id="barra-sectores">${chipsHtml(sectores)}</div>
          </fieldset>
          <fieldset class="kb-field kb-field--wide">
            <legend class="kb-label">Miembros (usuarios de barra)</legend>
            <div class="kb-chips" id="barra-miembros">${chipsHtml(usuarios.filter((u) => ["bartender", "atencion_barra"].includes(u.rol)))}</div>
          </fieldset>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="guardar-barra">Guardar barra</button>
              <button class="kb-btn kb-btn--ghost" type="button" data-accion="limpiar-barra">Limpiar formulario</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-barras">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-barras" data-filtro-tabla="#tabla-barras" placeholder="Buscar barra, tipo o sector…">
        </label>
      </div>
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-barras">
        <thead>
          <tr>
            <th>Barra</th><th>Tipo</th><th>Caja</th><th class="num">Cajas máx.</th><th class="num">Atención</th><th class="num">Bartenders</th><th>Sectores</th><th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${barras.map((b) => {
            const caja = cajas.find((c) => c.id === b.cajaId);
            const secs = (b.sectorIds || []).map((sid) => {
              const s = sectores.find((x) => x.id === sid);
              return s ? s.nombre : sid;
            });
            const miembros = (b.miembros || []).map((id) => usuarios.find((u) => u.id === id)?.nombre || id);
            return `<tr>
              <td data-label="Barra">${escaparHtml(b.nombre)}</td>
              <td data-label="Tipo">${escaparHtml(NOMBRE_TIPO_BARRA[b.tipo] || b.tipo)}</td>
              <td data-label="Caja">${escaparHtml(caja?.nombre || "—")}</td>
              <td class="num" data-label="Cajas máx.">${b.cajasMax ?? "—"}</td>
              <td class="num" data-label="Atención">${b.personalAtencion ?? "—"}</td>
              <td class="num" data-label="Bartenders">${b.maxBartender ?? b.personalBarra ?? "—"}</td>
              <td data-label="Sectores"><div class="kb-tags">${secs.map((nombre) => `<span class="kb-tag" data-tono="info">${escaparHtml(nombre)}</span>`).join("") || "—"}</div></td>
              <td data-label="Acciones">
                <div class="kb-rowactions">
                  <button class="kb-iconbtn kb-iconbtn--sm" type="button" title="Editar barra"
                          aria-label="Editar ${escaparHtml(b.nombre)}"
                          data-accion="editar-barra" data-barra-id="${b.id}">${icono("editar")}</button>
                </div>
              </td>
            </tr>`;
          }).join("")}
        </tbody>
      </table></div>
      ${barras.length ? "" : `<div class="kb-empty">${icono("copa")}<strong>Sin barras</strong><span>Crea la primera barra para organizar la atención y el cobro.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otro nombre de barra.</span></div>
    </section>`;
}

function seccionProductos() {
  const productos = obtener("productos");
  const categorias = obtener("categorias");
  const inventario = obtener("inventario");

  return `
    <section class="kb-admin__section" id="seccion-productos">
      <h2 class="kb-title">Productos</h2>
      <p class="kb-sub">Cada producto tiene dos pares de límites: reposición de almacén y stock mínimo/máximo en caja o barra.</p>

      <input type="hidden" id="prod-id" value="">
      <div class="kb-card">
        <p class="kb-panel__title">Datos del producto</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="prod-nombre">Nombre</label>
            <input type="text" class="kb-input" id="prod-nombre" placeholder="Ej. Pilsen Callao">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="prod-categoria">Categoría</label>
            <select class="kb-select" id="prod-categoria">${opcionesHtml(categorias)}</select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="prod-precio">Precio</label>
            <input type="number" class="kb-input" id="prod-precio" min="0" step="0.01" value="0">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="prod-min-almacen">Mínimo almacén</label>
            <input type="number" class="kb-input" id="prod-min-almacen" min="0" value="0">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="prod-max-almacen">Máximo almacén</label>
            <input type="number" class="kb-input" id="prod-max-almacen" min="0" value="0">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="prod-min-caja">Mínimo caja/barra</label>
            <input type="number" class="kb-input" id="prod-min-caja" min="0" value="0">
            <p class="kb-hint">Alerta de reposición en la caja; incluye frutas y productos de cócteles.</p>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="prod-max-caja">Máximo caja/barra</label>
            <input type="number" class="kb-input" id="prod-max-caja" min="0" value="0">
            <p class="kb-hint">Si se deja en 0, se usa el máximo de almacén.</p>
          </div>
          <div class="kb-field kb-field--wide">
            <label class="kb-check"><input type="checkbox" id="prod-activo" checked> Producto activo</label>
          </div>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="guardar-producto">Guardar producto</button>
              <button class="kb-btn kb-btn--ghost" type="button" data-accion="limpiar-producto">Limpiar formulario</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-productos">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-productos" data-filtro-tabla="#tabla-productos" placeholder="Buscar producto o categoría…">
        </label>
      </div>
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-productos">
        <thead>
          <tr>
            <th>Producto</th><th>Categoría</th><th class="num">Precio</th>
            <th class="num">Mín. almacén</th><th class="num">Máx. almacén</th>
            <th class="num">Mín. caja</th><th class="num">Máx. caja</th>
            <th class="num">Stock almacén</th><th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${productos.map((p) => {
            const cat = categorias.find((c) => c.id === p.categoriaId);
            const minCaja = p.minStockCaja ?? p.minStock ?? 0;
            const maxCaja = p.maxStockCaja ?? p.maxStock ?? 0;
            return `<tr>
              <td data-label="Producto">${escaparHtml(p.nombre)}${p.activo === false ? ' <span class="kb-tag" data-tono="danger">Inactivo</span>' : ""}</td>
              <td data-label="Categoría">${escaparHtml(cat?.nombre || p.categoriaId)}</td>
              <td class="num" data-label="Precio">${formatearMoneda(p.precio)}</td>
              <td class="num" data-label="Mín. almacén">${p.minStock ?? 0}</td>
              <td class="num" data-label="Máx. almacén">${p.maxStock ?? 0}</td>
              <td class="num" data-label="Mín. caja">${minCaja}</td>
              <td class="num" data-label="Máx. caja">${maxCaja}</td>
              <td class="num" data-label="Stock almacén">${stockDe(inventario, p.id, "almacen")}</td>
              <td data-label="Acciones">
                <div class="kb-rowactions">
                  <button class="kb-iconbtn kb-iconbtn--sm" type="button" title="Editar producto"
                          aria-label="Editar ${escaparHtml(p.nombre)}"
                          data-accion="editar-producto" data-producto-id="${p.id}">${icono("editar")}</button>
                </div>
              </td>
            </tr>`;
          }).join("")}
        </tbody>
      </table></div>
      ${productos.length ? "" : `<div class="kb-empty">${icono("lista")}<strong>Sin productos</strong><span>Crea el primer producto con el formulario de arriba.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otro nombre de producto.</span></div>
    </section>`;
}

function seccionProgramacion() {
  const programacion = obtener("programacion");
  const usuarios = obtener("usuarios");
  const cajas = obtener("cajas");
  const barras = obtener("barras");
  const sectores = obtener("sectores");
  const op = contextoOperacion();
  const mozos = usuarios.filter((u) => u.rol === "mozo" && u.activo);

  return `
    <section class="kb-admin__section" id="seccion-programacion">
      <h2 class="kb-title">Programación</h2>
      <p class="kb-sub">Asigna mozos, barras y sectores por fecha.</p>

      <h3 class="kb-admin__subtitle">Programación por fecha</h3>
      <div class="kb-card">
        <p class="kb-panel__title">Asignación del día</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="prog-fecha">Fecha</label>
            <input type="date" class="kb-input" id="prog-fecha" value="${op.fecha}">
            <p class="kb-hint">Elige la fecha y luego el personal asignado.</p>
          </div>
          <fieldset class="kb-field kb-field--wide">
            <legend class="kb-label">Mozos</legend>
            <div class="kb-chips" id="prog-mozos">${chipsHtml(mozos)}</div>
          </fieldset>
          <fieldset class="kb-field">
            <legend class="kb-label">Barras</legend>
            <div class="kb-chips" id="prog-barras">${chipsHtml(barras)}</div>
          </fieldset>
          <fieldset class="kb-field kb-field--wide">
            <legend class="kb-label">Sectores</legend>
            <div class="kb-chips" id="prog-sectores">${chipsHtml(sectores)}</div>
          </fieldset>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="guardar-programacion">Guardar programación</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-programacion">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-programacion" data-filtro-tabla="#tabla-programacion" placeholder="Buscar fecha, mozo o sector…">
        </label>
      </div>
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-programacion">
        <thead>
          <tr>
            <th>Fecha</th><th>Día</th><th>Mozos</th><th>Barras</th><th>Sectores</th><th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${programacion.map((entrada) => {
            const diaNombre = capitalizar(new Intl.DateTimeFormat("es-PE", { weekday: "long" }).format(new Date(`${entrada.fecha}T12:00:00`)));
            const mozosNombres = (entrada.mozos || []).map((id) => {
              const u = usuarios.find((x) => x.id === id);
              return u ? u.nombre : id;
            });
            const bs = (entrada.barras || []).map((id) => {
              const barra = barras.find((x) => x.id === id);
              return barra ? barra.nombre : id;
            });
            const s = (entrada.sectores || []).map((id) => {
              const sec = sectores.find((x) => x.id === id);
              return sec ? sec.nombre : id;
            });
            return `
              <tr>
                <td data-label="Fecha">${entrada.fecha}</td>
                <td data-label="Día">${diaNombre}</td>
                <td data-label="Mozos"><div class="kb-tags">${mozosNombres.map((nombre) => `<span class="kb-tag" data-tono="secondary">${escaparHtml(nombre)}</span>`).join("") || "—"}</div></td>
                <td data-label="Barras"><div class="kb-tags">${bs.map((nombre) => `<span class="kb-tag" data-tono="info">${escaparHtml(nombre)}</span>`).join("") || "—"}</div></td>
                <td data-label="Sectores"><div class="kb-tags">${s.map((nombre) => `<span class="kb-tag" data-tono="orange">${escaparHtml(nombre)}</span>`).join("") || "—"}</div></td>
                <td data-label="Acciones">
                  <div class="kb-rowactions">
                    <button class="kb-iconbtn kb-iconbtn--sm" type="button" title="Editar programación"
                            aria-label="Editar programación del ${entrada.fecha}"
                            data-accion="editar-programacion" data-fecha="${entrada.fecha}">${icono("editar")}</button>
                  </div>
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>
      ${programacion.length ? "" : `<div class="kb-empty">${icono("reloj")}<strong>Sin programación</strong><span>Asigna mozos, barras y sectores para una fecha.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otra fecha o nombre.</span></div>
    </section>`;
}

function seccionMermas() {
  const mermas = obtener("mermas");
  const productos = obtener("productos");
  const usuarios = obtener("usuarios");
  const visibles = filtroMermas === "todas"
    ? mermas
    : mermas.filter((m) => m.estado === filtroMermas);
  return `
    <section class="kb-admin__section" id="seccion-mermas">
      <h2 class="kb-title">Mermas</h2>
      <p class="kb-sub">Mermas registradas. Las de barra quedan pendientes hasta confirmarlas u observarlas.</p>

      <div class="kb-toolbar">
        <div class="kb-actions" role="group" aria-label="Filtrar mermas por estado">
          ${["todas", "pendiente", "confirmada", "observada"].map((estado) => `
            <button class="kb-btn ${filtroMermas === estado ? "kb-btn--primary" : "kb-btn--ghost"}"
                    type="button" data-accion="filtrar-mermas" data-filtro="${estado}"
                    aria-pressed="${filtroMermas === estado}">
              ${capitalizar(estado)}
            </button>`).join("")}
        </div>
        <label class="kb-search" for="buscar-mermas">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-mermas" data-filtro-tabla="#tabla-mermas" placeholder="Buscar producto, motivo o responsable…">
        </label>
      </div>

      ${visibles.length ? `
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-mermas">
        <thead>
          <tr>
            <th>Fecha</th><th>Producto</th><th>Cantidad</th><th>Motivo</th><th>Registrado por</th><th>Estado</th><th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${visibles.map((m) => {
            const producto = productos.find((p) => p.id === m.productoId) || {};
            const usuario = usuarios.find((u) => u.id === m.registradoPor) || {};
            const pendiente = m.estado === "pendiente";
            const tono = m.estado === "confirmada" ? "secondary" : m.estado === "observada" ? "danger" : "gold";
            return `
              <tr>
                <td data-label="Fecha">${formatearFecha(m.fecha)} ${formatearHora(m.fecha)}</td>
                <td data-label="Producto">${escaparHtml(producto.nombre || m.productoId)}</td>
                <td class="num" data-label="Cantidad">${m.cantidad}</td>
                <td data-label="Motivo">${escaparHtml(m.motivo)}</td>
                <td data-label="Registrado por">${escaparHtml(usuario.nombre || m.registradoPor)}</td>
                <td data-label="Estado"><div class="kb-tags"><span class="kb-tag" data-tono="${tono}">${capitalizar(m.estado)}</span></div></td>
                <td data-label="Acciones">
                  ${pendiente
                    ? `<div class="kb-rowactions">
                         <button class="kb-iconbtn kb-iconbtn--sm" type="button" title="Confirmar merma"
                                 data-accion="confirmar-merma" data-merma-id="${m.id}" aria-label="Confirmar merma ${m.id}">${icono("check")}</button>
                         <button class="kb-iconbtn kb-iconbtn--sm" type="button" title="Observar merma"
                                 data-accion="observar-merma" data-merma-id="${m.id}" aria-label="Observar merma ${m.id}">${icono("alerta")}</button>
                       </div>`
                    : "—"}
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>`
      : `<div class="kb-empty">${icono("merma")}<strong>Sin mermas</strong><span>No hay mermas con el filtro seleccionado.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otro producto o motivo.</span></div>
    </section>`;
}

function seccionReportes() {
  const productos = obtener("productos");
  const subpedidos = obtener("subpedidos");
  const mermas = obtener("mermas");
  const inventario = obtener("inventario");
  const movimientos = obtener("movimientosAlmacen");
  const barras = obtener("barras");
  const cajas = obtener("cajas").map((c) => c.id);

  const filas = [];
  for (const producto of productos) {
    const actualAlmacen = stockDe(inventario, producto.id, "almacen");
    const conciliacion = conciliarProducto({
      productoId: producto.id,
      cajas,
      inicial: { almacen: actualAlmacen },
      movimientos,
      subpedidos,
      mermas,
      barras,
      actual: { almacen: actualAlmacen },
    });
    const almacen = conciliacion.almacen;
    const inicial = actualAlmacen + almacen.entregado - almacen.devuelto + almacen.merma;
    const esperado = inicial - almacen.entregado + almacen.devuelto - almacen.merma;
    const diferencia = diferenciaSobrante(actualAlmacen, esperado);
    filas.push({
      producto,
      inicial,
      entregado: almacen.entregado,
      vendido: conciliacion.totales.vendido,
      mermaCaja: conciliacion.totales.mermaCaja,
      mermaAlmacen: conciliacion.totales.mermaAlmacen,
      devuelto: almacen.devuelto,
      esperado,
      diferencia,
    });
  }

  return `
    <section class="kb-admin__section" id="seccion-reportes">
      <h2 class="kb-title">Reportes</h2>
      <p class="kb-sub">Conciliación por producto: inicial → entregado → vendido → merma caja/almacén → devuelto → sobrante esperado.</p>
      <div class="kb-report__head">
        <img src="${escaparHtml(obtener("config")?.logo || "assets/img/logo.png")}" alt="" width="40" height="40">
        <div>
          <strong>${escaparHtml(obtener("config")?.nombre || "Kokobombo Tarapoto")} · Reporte general</strong>
          <span>${capitalizar(formatearFechaDia(contextoOperacion().fecha))} ${formatearFechaSinDia(contextoOperacion().fecha)}</span>
        </div>
      </div>
      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-reportes">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-reportes" data-filtro-tabla="#tabla-reportes" placeholder="Buscar producto en el reporte…">
        </label>
      </div>
      ${filas.length ? `
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack kb-table--compact" id="tabla-reportes">
        <thead>
          <tr>
            <th>Producto</th><th class="num">Inicial</th><th class="num">Entregado</th><th class="num">Vendido</th>
            <th class="num">Merma caja</th><th class="num">Merma almacén</th><th class="num">Devuelto</th><th class="num">Esperado</th><th class="num">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          ${filas.map((f) => `
            <tr>
              <td data-label="Producto">${escaparHtml(f.producto.nombre)}</td>
              <td class="num" data-label="Inicial">${f.inicial}</td>
              <td class="num" data-label="Entregado">${f.entregado}</td>
              <td class="num" data-label="Vendido">${f.vendido}</td>
              <td class="num" data-label="Merma caja">${f.mermaCaja}</td>
              <td class="num" data-label="Merma almacén">${f.mermaAlmacen}</td>
              <td class="num" data-label="Devuelto">${f.devuelto}</td>
              <td class="num" data-label="Esperado">${f.esperado}</td>
              <td class="num" data-label="Diferencia" data-signo="${f.diferencia < 0 ? "neg" : f.diferencia > 0 ? "pos" : "cero"}">${f.diferencia > 0 ? "+" : ""}${f.diferencia}</td>
            </tr>`).join("")}
        </tbody>
        <tfoot>
          <tr>
            <td data-label="Producto">Totales</td>
            <td class="num" data-label="Inicial">${filas.reduce((s, f) => s + Number(f.inicial || 0), 0)}</td>
            <td class="num" data-label="Entregado">${filas.reduce((s, f) => s + Number(f.entregado || 0), 0)}</td>
            <td class="num" data-label="Vendido">${filas.reduce((s, f) => s + Number(f.vendido || 0), 0)}</td>
            <td class="num" data-label="Merma caja">${filas.reduce((s, f) => s + Number(f.mermaCaja || 0), 0)}</td>
            <td class="num" data-label="Merma almacén">${filas.reduce((s, f) => s + Number(f.mermaAlmacen || 0), 0)}</td>
            <td class="num" data-label="Devuelto">${filas.reduce((s, f) => s + Number(f.devuelto || 0), 0)}</td>
            <td class="num" data-label="Esperado">${filas.reduce((s, f) => s + Number(f.esperado || 0), 0)}</td>
            <td class="num" data-label="Diferencia" data-signo="cero">${filas.reduce((s, f) => s + Number(f.diferencia || 0), 0)}</td>
          </tr>
        </tfoot>
      </table></div>`
      : `<div class="kb-empty">${icono("grafico")}<strong>Sin datos para reportar</strong><span>Registra productos y movimientos para ver la conciliación.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otro nombre de producto.</span></div>
    </section>`;
}

function seccionConfiguracion() {
  const config = obtener("config");
  const dias = (config && config.diasOperacion) || ["viernes", "sabado", "domingo"];
  const logo = config?.logo || "assets/img/logo.png";
  const fechas = fechasProgramadas(obtener("programacion"));
  return `
    <section class="kb-admin__section" id="seccion-configuracion">
      <h2 class="kb-title">Configuración del negocio</h2>
      <p class="kb-sub">Logo, nombre, ciudad, días de operación y fecha simulada.</p>

      <div class="kb-card">
        <p class="kb-panel__title">Datos del negocio</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="cfg-logo">Logo del negocio</label>
            <img id="cfg-logo-preview" src="${escaparHtml(logo)}" alt="Vista previa del logo"
                 width="72" height="72" style="object-fit:contain;border-radius:12px;background:var(--surface-2);padding:6px;">
            <input type="file" class="kb-input" id="cfg-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml">
            <p class="kb-hint">Se guarda en el navegador como imagen del negocio.</p>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="cfg-nombre">Nombre del negocio</label>
            <input type="text" class="kb-input" id="cfg-nombre" value="${escaparHtml(config && config.nombre || "")}">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="cfg-ciudad">Ciudad</label>
            <input type="text" class="kb-input" id="cfg-ciudad" value="${escaparHtml(config && config.ciudad || "")}">
          </div>
          <div class="kb-field">
            <label class="kb-label" for="cfg-fecha-simulada">Fecha de operación simulada</label>
            <select class="kb-select" id="cfg-fecha-simulada">
              <option value="">Automática (más cercana)</option>
              ${fechas.map((fecha) => `
                <option value="${fecha}" ${config?.fechaSimulada === fecha ? "selected" : ""}>
                  ${capitalizar(formatearFechaDia(fecha))} ${formatearFechaSinDia(fecha)}
                </option>`).join("")}
            </select>
            <p class="kb-hint">Solo fechas con programación guardada.</p>
          </div>
          <fieldset class="kb-field kb-field--wide">
            <legend class="kb-label">Días de operación</legend>
            <div class="kb-chips" role="group" aria-label="Días de operación">
              ${["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"].map((dia) => `
                <label class="kb-chipcheck">
                  <input type="checkbox" class="kb-admin__day" data-dia="${dia}" ${dias.includes(dia) ? "checked" : ""}>
                  <span>${capitalizar(dia)}</span>
                </label>`).join("")}
            </div>
          </fieldset>
          <div class="kb-field kb-field--wide">
            <label class="kb-check">
              <input type="checkbox" id="cfg-conteo-insumos" ${config?.conteoInsumos ? "checked" : ""}>
              Contar insumos de cócteles en apertura y cierre
            </label>
            <p class="kb-hint">Incluye frutas, hierbas y otros insumos de la categoría “Insumos de cóctel”.</p>
          </div>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="guardar-config">Guardar configuración</button>
            </div>
          </div>
        </div>
      </div>
    </section>`;
}

export function montar(contenedor) {
  const usuario = usuarioActual();
  const seccionContenedor = contenedor.querySelector("#admin-contenido");
  if (!usuario || !seccionContenedor) return undefined;

  let seccionActiva = "dashboard";

  function renderSeccion(id) {
    seccionActiva = id;
    const html = {
      dashboard: seccionDashboard(),
      sectores: seccionSectores(),
      usuarios: seccionUsuarios(),
      cajas: seccionCajas(),
      barras: seccionBarras(),
      productos: seccionProductos(),
      programacion: seccionProgramacion(),
      mermas: seccionMermas(),
      reportes: seccionReportes(),
      configuracion: seccionConfiguracion(),
    }[id];
    seccionContenedor.innerHTML = html;
    contenedor.querySelectorAll(".kb-nav__item").forEach((t) => {
      const activa = t.dataset.seccion === id;
      t.setAttribute("aria-selected", String(activa));
      t.setAttribute("aria-current", activa ? "page" : "false");
      t.classList.toggle("kb-nav__item--active", activa);
    });
  }

  function manejarClick(evento) {
    const tab = evento.target.closest("[data-seccion]");
    if (tab) {
      renderSeccion(tab.dataset.seccion);
      return;
    }

    if (evento.target.matches("[data-accion='cerrar-sesion']")) {
      cerrarSesion();
      return;
    }

    if (evento.target.matches("[data-accion='crear-sector']")) {
      const nombre = contenedor.querySelector("#sec-nombre").value.trim();
      const cantidad = Number(contenedor.querySelector("#sec-mesas").value);
      if (!nombre) {
        aviso("Escribe un nombre para el sector.", { tipo: "error" });
        return;
      }
      if (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > 60) {
        aviso("La cantidad de mesas debe estar entre 0 y 60.", { tipo: "error" });
        return;
      }
      transaccion((datos) => {
        let id = `sec-${slug(nombre)}`;
        while (datos.sectores.some((s) => s.id === id)) id = `${id}-${Math.floor(Math.random() * 1000)}`;
        const orden = Math.max(0, ...datos.sectores.map((s) => Number(s.orden) || 0)) + 1;
        datos.sectores.push({ id, nombre, cantidadMesas: cantidad, orden });
        let numero = Math.max(0, ...datos.mesas.map((m) => Number(m.numero) || 0));
        for (let i = 0; i < cantidad; i += 1) {
          numero += 1;
          datos.mesas.push({
            id: `mesa-${String(numero).padStart(2, "0")}`,
            numero,
            sectorId: id,
            estado: "libre",
          });
        }
      });
      renderSeccion(seccionActiva);
      aviso(`Sector "${nombre}" creado con ${cantidad} mesa(s).`, { tipo: "exito" });
      return;
    }

    if (evento.target.matches("[data-accion='editar-usuario']")) {
      const u = obtener("usuarios").find((x) => x.id === evento.target.dataset.usuarioId);
      if (!u) return;
      contenedor.querySelector("#usr-id").value = u.id;
      contenedor.querySelector("#usr-nombre").value = u.nombre;
      contenedor.querySelector("#usr-usuario").value = u.usuario;
      contenedor.querySelector("#usr-clave").value = u.clave;
      contenedor.querySelector("#usr-rol").value = u.rol;
      contenedor.querySelector("#usr-sector").value = (u.sectorIds || [])[0] || "";
      contenedor.querySelector("#usr-caja").value = u.cajaId || "";
      contenedor.querySelector("#usr-barra").value = u.barraId || "";
      contenedor.querySelector("#usr-nombre").focus();
      return;
    }

    if (evento.target.matches("[data-accion='limpiar-usuario']")) {
      limpiarFormularioUsuario(contenedor);
      return;
    }

    if (evento.target.matches("[data-accion='guardar-usuario']")) {
      const id = contenedor.querySelector("#usr-id").value;
      const nombre = contenedor.querySelector("#usr-nombre").value.trim();
      const usuarioNombre = contenedor.querySelector("#usr-usuario").value.trim();
      const clave = contenedor.querySelector("#usr-clave").value.trim();
      const rol = contenedor.querySelector("#usr-rol").value;
      const sectorId = contenedor.querySelector("#usr-sector").value;
      const cajaId = contenedor.querySelector("#usr-caja").value;
      const barraId = contenedor.querySelector("#usr-barra").value;

      if (!nombre || !usuarioNombre || !clave) {
        aviso("Nombre, usuario y contraseña son obligatorios.", { tipo: "error" });
        return;
      }
      const usuarios = obtener("usuarios");
      if (usuarios.some((u) => u.id !== id && u.usuario.toLowerCase() === usuarioNombre.toLowerCase())) {
        aviso("Ese nombre de usuario ya existe.", { tipo: "error" });
        return;
      }

      if (["bartender", "atencion_barra"].includes(rol) && barraId) {
        const barra = obtener("barras").find((b) => b.id === barraId);
        const validacion = validarPersonalBarra({
          barra,
          rol,
          usuarios,
          excluirUsuarioId: id || null,
        });
        if (!validacion.valida) {
          aviso(validacion.motivo, { tipo: "error" });
          return;
        }
      }

      transaccion((datos) => {
        const idx = datos.usuarios.findIndex((u) => u.id === id);
        const base = idx >= 0 ? datos.usuarios[idx] : { id: nuevoId("u"), activo: true };
        const nuevo = {
          ...base,
          nombre,
          usuario: usuarioNombre,
          clave,
          rol,
        };
        delete nuevo.sectorIds;
        delete nuevo.cajaId;
        delete nuevo.barraId;
        if (rol === "mozo" && sectorId) nuevo.sectorIds = [sectorId];
        if (rol === "cajero" && cajaId) nuevo.cajaId = cajaId;
        if (["bartender", "atencion_barra"].includes(rol) && barraId) nuevo.barraId = barraId;

        if (idx >= 0) datos.usuarios[idx] = nuevo;
        else datos.usuarios.push(nuevo);

        // Mantiene sincronizados los miembros de las barras.
        for (const barra of datos.barras) {
          const miembros = new Set(barra.miembros || []);
          miembros.delete(nuevo.id);
          if (nuevo.barraId === barra.id) miembros.add(nuevo.id);
          barra.miembros = [...miembros];
        }
      });
      limpiarFormularioUsuario(contenedor);
      renderSeccion(seccionActiva);
      aviso("Usuario guardado.", { tipo: "exito" });
      return;
    }

    if (evento.target.matches("[data-accion='editar-caja']")) {
      const caja = obtener("cajas").find((c) => c.id === evento.target.dataset.cajaId);
      if (!caja) return;
      contenedor.querySelector("#caja-id").value = caja.id;
      contenedor.querySelector("#caja-nombre").value = caja.nombre;
      marcarSeleccion(contenedor.querySelector("#caja-categorias"), caja.categoriaIds || []);
      marcarSeleccion(contenedor.querySelector("#caja-sectores"), caja.sectorIds || []);
      marcarSeleccion(
        contenedor.querySelector("#caja-barras"),
        caja.barraIds?.length ? caja.barraIds : (caja.barraId ? [caja.barraId] : []),
      );
      contenedor.querySelector("#caja-nombre").focus();
      return;
    }

    if (evento.target.matches("[data-accion='limpiar-caja']")) {
      limpiarFormularioCaja(contenedor);
      return;
    }

    if (evento.target.matches("[data-accion='guardar-caja']")) {
      const id = contenedor.querySelector("#caja-id").value;
      const nombre = contenedor.querySelector("#caja-nombre").value.trim();
      const categoriaIds = listaIds(contenedor.querySelector("#caja-categorias"));
      const sectorIds = listaIds(contenedor.querySelector("#caja-sectores"));
      // El orden de los chips define la barra destino: la primera marcada.
      const barraIds = listaIds(contenedor.querySelector("#caja-barras"));
      if (!nombre || !categoriaIds.length) {
        aviso("La caja necesita nombre y al menos una categoría.", { tipo: "error" });
        return;
      }
      if (!barraIds.length) {
        aviso("Selecciona al menos una barra disponible.", { tipo: "error" });
        return;
      }
      const barras = obtener("barras");
      for (const barraId of barraIds) {
        const barra = barras.find((b) => b.id === barraId);
        const validacion = validarCajaBarra({
          barra,
          cajas: obtener("cajas"),
          excluirCajaId: id || null,
        });
        if (!validacion.valida) {
          aviso(validacion.motivo, { tipo: "error" });
          return;
        }
      }
      const barraId = barraIds[0];
      transaccion((datos) => {
        const idx = datos.cajas.findIndex((c) => c.id === id);
        const base = idx >= 0 ? datos.cajas[idx] : { id: nuevoId("caja") };
        const nuevo = { ...base, nombre, categoriaIds, sectorIds, barraIds, barraId };
        if (idx >= 0) datos.cajas[idx] = nuevo;
        else datos.cajas.push(nuevo);
        // La caja vinculada de cada barra debe seguir apuntando a una caja
        // que realmente la tiene disponible.
        for (const barra of datos.barras) {
          if (barraIds.includes(barra.id) && !barra.cajaId) barra.cajaId = id;
        }
      });
      limpiarFormularioCaja(contenedor);
      renderSeccion(seccionActiva);
      aviso("Caja guardada.", { tipo: "exito" });
      return;
    }

    if (evento.target.matches("[data-accion='editar-barra']")) {
      const barra = obtener("barras").find((b) => b.id === evento.target.dataset.barraId);
      if (!barra) return;
      contenedor.querySelector("#barra-id").value = barra.id;
      contenedor.querySelector("#barra-nombre").value = barra.nombre;
      contenedor.querySelector("#barra-tipo").value = barra.tipo;
      contenedor.querySelector("#barra-caja").value = barra.cajaId || "";
      contenedor.querySelector("#barra-cajas-max").value = barra.cajasMax || 1;
      contenedor.querySelector("#barra-personal-atencion").value = barra.personalAtencion || 0;
      contenedor.querySelector("#barra-max-bartender").value = barra.maxBartender ?? barra.personalBarra ?? 0;
      marcarSeleccion(contenedor.querySelector("#barra-sectores"), barra.sectorIds || []);
      marcarSeleccion(contenedor.querySelector("#barra-miembros"), barra.miembros || []);
      contenedor.querySelector("#barra-nombre").focus();
      return;
    }

    if (evento.target.matches("[data-accion='limpiar-barra']")) {
      limpiarFormularioBarra(contenedor);
      return;
    }

    if (evento.target.matches("[data-accion='guardar-barra']")) {
      const id = contenedor.querySelector("#barra-id").value;
      const nombre = contenedor.querySelector("#barra-nombre").value.trim();
      const tipo = contenedor.querySelector("#barra-tipo").value;
      const cajaId = contenedor.querySelector("#barra-caja").value;
      const cajasMax = Number(contenedor.querySelector("#barra-cajas-max").value);
      const personalAtencion = Number(contenedor.querySelector("#barra-personal-atencion").value) || 0;
      const maxBartender = Number(contenedor.querySelector("#barra-max-bartender").value) || 0;
      const sectorIds = listaIds(contenedor.querySelector("#barra-sectores"));
      const miembros = listaIds(contenedor.querySelector("#barra-miembros"));
      const totalCajas = obtener("cajas").length;

      if (!nombre) {
        aviso("La barra necesita un nombre.", { tipo: "error" });
        return;
      }
      if (!Number.isInteger(cajasMax) || cajasMax < 1 || (totalCajas && cajasMax > totalCajas)) {
        aviso(`Cajas máximas debe estar entre 1 y ${totalCajas || 20}.`, { tipo: "error" });
        return;
      }
      if (personalAtencion + maxBartender > 20) {
        aviso("El aforo de la barra no puede superar 20 personas (atención + bartenders).", { tipo: "error" });
        return;
      }

      const barraId = id || nuevoId("barra");
      const barraActual = obtener("barras").find((b) => b.id === barraId) || {};
      const validacionMiembros = validarMiembrosBarra({
        barra: {
          ...barraActual,
          id: barraId,
          nombre,
          cajasMax,
          personalAtencion,
          maxBartender,
        },
        usuarios: obtener("usuarios"),
        miembros,
      });
      if (!validacionMiembros.valida) {
        aviso(validacionMiembros.motivo, { tipo: "error" });
        return;
      }
      const asignadas = cajasAsignadas(barraId, obtener("cajas")).length;
      if (asignadas > cajasMax) {
        aviso(`Esta barra tiene ${asignadas} caja(s) asignada(s); no puedes bajar el máximo a ${cajasMax}.`, { tipo: "error" });
        return;
      }

      transaccion((datos) => {
        const idx = datos.barras.findIndex((b) => b.id === barraId);
        const base = idx >= 0 ? datos.barras[idx] : { id: barraId };
        const nuevo = {
          ...base,
          nombre, tipo, cajaId, cajasMax, personalAtencion, maxBartender,
          personalBarra: maxBartender, // compatibilidad con datos antiguos
          sectorIds, miembros,
        };
        if (idx >= 0) datos.barras[idx] = nuevo;
        else datos.barras.push(nuevo);

        // La lista de miembros de la barra es la fuente de verdad al guardar
        // su configuración: mantiene sincronizada la ficha del usuario.
        for (const usuario of datos.usuarios) {
          if (!["bartender", "atencion_barra"].includes(usuario.rol)) continue;
          if (miembros.includes(usuario.id)) usuario.barraId = barraId;
          else if (usuario.barraId === barraId) delete usuario.barraId;
        }
      });
      limpiarFormularioBarra(contenedor);
      renderSeccion(seccionActiva);
      aviso("Barra guardada.", { tipo: "exito" });
      return;
    }

    if (evento.target.matches("[data-accion='editar-producto']")) {
      const producto = obtener("productos").find((p) => p.id === evento.target.dataset.productoId);
      if (!producto) return;
      contenedor.querySelector("#prod-id").value = producto.id;
      contenedor.querySelector("#prod-nombre").value = producto.nombre;
      contenedor.querySelector("#prod-categoria").value = producto.categoriaId || "";
      contenedor.querySelector("#prod-precio").value = producto.precio ?? 0;
      contenedor.querySelector("#prod-min-almacen").value = producto.minStock ?? 0;
      contenedor.querySelector("#prod-max-almacen").value = producto.maxStock ?? 0;
      contenedor.querySelector("#prod-min-caja").value = producto.minStockCaja ?? producto.minStock ?? 0;
      contenedor.querySelector("#prod-max-caja").value = producto.maxStockCaja ?? producto.maxStock ?? 0;
      contenedor.querySelector("#prod-activo").checked = producto.activo !== false;
      contenedor.querySelector("#prod-nombre").focus();
      return;
    }

    if (evento.target.matches("[data-accion='limpiar-producto']")) {
      limpiarFormularioProducto(contenedor);
      return;
    }

    if (evento.target.matches("[data-accion='guardar-producto']")) {
      const id = contenedor.querySelector("#prod-id").value;
      const nombre = contenedor.querySelector("#prod-nombre").value.trim();
      const categoriaId = contenedor.querySelector("#prod-categoria").value;
      const precio = Number(contenedor.querySelector("#prod-precio").value);
      const minStock = Number(contenedor.querySelector("#prod-min-almacen").value) || 0;
      const maxStock = Number(contenedor.querySelector("#prod-max-almacen").value) || 0;
      const minStockCaja = Number(contenedor.querySelector("#prod-min-caja").value) || 0;
      const maxStockCaja = Number(contenedor.querySelector("#prod-max-caja").value) || 0;
      const activo = contenedor.querySelector("#prod-activo").checked;

      if (!nombre || !categoriaId) {
        aviso("El producto necesita nombre y categoría.", { tipo: "error" });
        return;
      }
      if (!Number.isFinite(precio) || precio < 0) {
        aviso("El precio debe ser un número mayor o igual a cero.", { tipo: "error" });
        return;
      }
      if (minStock > maxStock && maxStock > 0) {
        aviso("El mínimo de almacén no puede superar su máximo.", { tipo: "error" });
        return;
      }
      if (minStockCaja > maxStockCaja && maxStockCaja > 0) {
        aviso("El mínimo de caja/barra no puede superar su máximo.", { tipo: "error" });
        return;
      }

      transaccion((datos) => {
        const idx = datos.productos.findIndex((p) => p.id === id);
        const base = idx >= 0 ? datos.productos[idx] : { id: nuevoId("prod") };
        datos.productos[idx >= 0 ? idx : datos.productos.length] = {
          ...base,
          nombre, categoriaId, precio,
          minStock, maxStock, minStockCaja, maxStockCaja, activo,
        };
      });
      limpiarFormularioProducto(contenedor);
      renderSeccion(seccionActiva);
      aviso("Producto guardado.", { tipo: "exito" });
      return;
    }

    if (evento.target.matches("[data-accion='editar-programacion']")) {
      const fecha = evento.target.dataset.fecha;
      const entrada = obtener("programacion").find((p) => p.fecha === fecha);
      if (!entrada) return;
      contenedor.querySelector("#prog-fecha").value = entrada.fecha;
      marcarSeleccion(contenedor.querySelector("#prog-mozos"), entrada.mozos || []);
      marcarSeleccion(contenedor.querySelector("#prog-barras"), entrada.barras || []);
      marcarSeleccion(contenedor.querySelector("#prog-sectores"), entrada.sectores || []);
      contenedor.querySelector("#prog-fecha").focus();
      return;
    }

    if (evento.target.matches("[data-accion='guardar-programacion']")) {
      const fecha = contenedor.querySelector("#prog-fecha").value;
      if (!fecha) {
        aviso("Elige una fecha.", { tipo: "error" });
        return;
      }
      const programacion = obtener("programacion");
      const existente = programacion.find((p) => p.fecha === fecha);
      const mozos = listaIds(contenedor.querySelector("#prog-mozos"));
      const barras = listaIds(contenedor.querySelector("#prog-barras"));
      const sectores = listaIds(contenedor.querySelector("#prog-sectores"));

      transaccion((datos) => {
        const idx = datos.programacion.findIndex((p) => p.fecha === fecha);
        const base = idx >= 0 ? datos.programacion[idx] : {
          id: `prog-${fecha}`,
          fecha,
          creadoPor: usuario.id,
        };
        const asignacionesMozos = {};
        for (const mozoId of mozos) {
          const previos = base.asignacionesMozos?.[mozoId] || [];
          asignacionesMozos[mozoId] = sectores.filter((s) => previos.includes(s));
        }
        // Si no había asignación previa, el mozo queda con todos los sectores.
        for (const mozoId of mozos) {
          if (!asignacionesMozos[mozoId].length) asignacionesMozos[mozoId] = [...sectores];
        }
        const nueva = {
          ...base,
          mozos,
          barras,
          sectores,
          asignacionesMozos,
        };
        if (idx >= 0) datos.programacion[idx] = nueva;
        else datos.programacion.push(nueva);
      });
      renderSeccion(seccionActiva);
      aviso(`Programación de ${fecha} guardada.`, { tipo: "exito" });
      return;
    }

    if (evento.target.matches("[data-accion='filtrar-mermas']")) {
      filtroMermas = evento.target.dataset.filtro;
      renderSeccion(seccionActiva);
      return;
    }

    if (evento.target.matches("[data-accion='observar-merma']")) {
      const id = evento.target.dataset.mermaId;
      transaccion((datos) => {
        const m = datos.mermas.find((x) => x.id === id);
        if (!m || m.estado !== "pendiente") return;
        m.estado = "observada";
        m.confirmadoPor = usuario.id;
      });
      renderSeccion(seccionActiva);
      aviso("Merma observada. No afecta los reportes.", { tipo: "info" });
      return;
    }

    if (evento.target.matches("[data-accion='toggle-usuario']")) {
      const id = evento.target.dataset.usuarioId;
      const usuarios = obtener("usuarios");
      const idx = usuarios.findIndex((u) => u.id === id);
      if (idx === -1) return;
      const u = { ...usuarios[idx], activo: !usuarios[idx].activo };
      const nuevos = [...usuarios];
      nuevos[idx] = u;
      guardarColeccion("usuarios", nuevos);
      renderSeccion(seccionActiva);
      aviso(`Usuario ${u.activo ? "activado" : "desactivado"}.`, { tipo: "info" });
      return;
    }

    if (evento.target.matches("[data-accion='confirmar-merma']")) {
      const id = evento.target.dataset.mermaId;
      const mermas = obtener("mermas");
      const idx = mermas.findIndex((m) => m.id === id);
      if (idx === -1) return;
      const m = { ...mermas[idx], estado: "confirmada", confirmadoPor: usuario.id };
      const nuevos = [...mermas];
      nuevos[idx] = m;
      guardarColeccion("mermas", nuevos);
      renderSeccion(seccionActiva);
      aviso("Merma confirmada.", { tipo: "exito" });
      return;
    }

    if (evento.target.matches(".kb-admin__day")) {
      const dia = evento.target.dataset.dia;
      const config = obtener("config");
      const dias = new Set(config.diasOperacion || []);
      if (dias.has(dia)) dias.delete(dia);
      else dias.add(dia);
      const orden = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
      const nuevo = {
        ...config,
        diasOperacion: [...dias].sort((a, b) => orden.indexOf(a) - orden.indexOf(b)),
      };
      guardarColeccion("config", nuevo);
      renderSeccion(seccionActiva);
      aviso("Días de operación actualizados.", { tipo: "exito" });
      return;
    }

    if (evento.target.matches("[data-accion='guardar-config']")) {
      const nombre = contenedor.querySelector("#cfg-nombre").value.trim();
      const ciudad = contenedor.querySelector("#cfg-ciudad").value.trim();
      const fechaSimulada = contenedor.querySelector("#cfg-fecha-simulada").value || null;
      const conteoInsumos = contenedor.querySelector("#cfg-conteo-insumos").checked;
      const config = obtener("config");
      const nuevo = { ...config, nombre, ciudad, fechaSimulada, conteoInsumos };
      guardarColeccion("config", nuevo);
      const marcaNombre = contenedor.querySelector(".marca__nombre");
      const marcaLugar = contenedor.querySelector(".marca__lugar");
      if (marcaNombre) marcaNombre.textContent = nombre || nuevo.nombreCorto || "Kokobombo";
      if (marcaLugar) marcaLugar.textContent = ciudad || "Tarapoto";
      renderSeccion(seccionActiva);
      aviso("Configuración guardada.", { tipo: "exito" });
      return;
    }
  }

  function manejarChange(evento) {
    if (evento.target.matches("#cfg-logo")) {
      const archivo = evento.target.files?.[0];
      if (!archivo) return;
      if (!archivo.type.startsWith("image/")) {
        aviso("El logo debe ser una imagen.", { tipo: "error" });
        return;
      }
      if (archivo.size > 1024 * 1024) {
        aviso("El logo no debe superar 1 MB.", { tipo: "error" });
        return;
      }
      const lector = new FileReader();
      lector.onload = () => {
        guardarColeccion("config", { ...obtener("config"), logo: lector.result });
        const preview = contenedor.querySelector("#cfg-logo-preview");
        if (preview) preview.src = lector.result;
        aviso("Logo actualizado.", { tipo: "exito" });
      };
      lector.readAsDataURL(archivo);
    }
  }

  contenedor.addEventListener("click", manejarClick);
  contenedor.addEventListener("change", manejarChange);

  renderSeccion("dashboard");
  return () => {
    contenedor.removeEventListener("click", manejarClick);
    contenedor.removeEventListener("change", manejarChange);
  };
}

function marcarSeleccion(control, valores = []) {
  if (!control) return;
  const set = new Set(valores);
  if (control.matches?.("select")) {
    [...control.options].forEach((opcion) => {
      opcion.selected = set.has(opcion.value);
    });
    return;
  }
  control.querySelectorAll("input[type='checkbox'], input[type='radio']").forEach((input) => {
    input.checked = set.has(input.value);
  });
}

function limpiarFormularioUsuario(contenedor) {
  contenedor.querySelector("#usr-id").value = "";
  contenedor.querySelector("#usr-nombre").value = "";
  contenedor.querySelector("#usr-usuario").value = "";
  contenedor.querySelector("#usr-clave").value = "1234";
  contenedor.querySelector("#usr-rol").value = "mozo";
  contenedor.querySelector("#usr-sector").value = "";
  contenedor.querySelector("#usr-caja").value = "";
  contenedor.querySelector("#usr-barra").value = "";
}

function limpiarFormularioCaja(contenedor) {
  contenedor.querySelector("#caja-id").value = "";
  contenedor.querySelector("#caja-nombre").value = "";
  marcarSeleccion(contenedor.querySelector("#caja-categorias"), []);
  marcarSeleccion(contenedor.querySelector("#caja-sectores"), []);
  marcarSeleccion(contenedor.querySelector("#caja-barras"), []);
}

function limpiarFormularioBarra(contenedor) {
  contenedor.querySelector("#barra-id").value = "";
  contenedor.querySelector("#barra-nombre").value = "";
  contenedor.querySelector("#barra-tipo").value = "bartender";
  contenedor.querySelector("#barra-caja").value = "";
  contenedor.querySelector("#barra-cajas-max").value = 1;
  contenedor.querySelector("#barra-personal-atencion").value = 0;
  contenedor.querySelector("#barra-max-bartender").value = 0;
  marcarSeleccion(contenedor.querySelector("#barra-sectores"), []);
  marcarSeleccion(contenedor.querySelector("#barra-miembros"), []);
}

function limpiarFormularioProducto(contenedor) {
  contenedor.querySelector("#prod-id").value = "";
  contenedor.querySelector("#prod-nombre").value = "";
  contenedor.querySelector("#prod-categoria").value = obtener("categorias")[0]?.id || "";
  contenedor.querySelector("#prod-precio").value = 0;
  contenedor.querySelector("#prod-min-almacen").value = 0;
  contenedor.querySelector("#prod-max-almacen").value = 0;
  contenedor.querySelector("#prod-min-caja").value = 0;
  contenedor.querySelector("#prod-max-caja").value = 0;
  contenedor.querySelector("#prod-activo").checked = true;
}
