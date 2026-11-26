/**
 * Vista de Almacén (Fase 7).
 *
 * Cuatro pestañas:
 *   1. Stock         — stock de cada producto por ubicación (almacén y cajas).
 *   2. Entregas a caja — registrar movimientos de entrega de almacén a caja
 *      (al abrir turno).
 *   3. Mermas         — registrar mermas de almacén con motivo y observación.
 *   4. Conciliación   — por producto: inicial → entregado → vendido → merma →
 *      sobrante esperado vs. sobrante contado, con diferencia resaltada.
 *
 * Toda la regla vive en /js/reglas; esta vista solo pinta y llama a datos.js.
 * Respeta diseno.md: modo claro/oscuro, estados con color+icono+texto,
 * escritorio o tablet (horizontal), sin dependencias externas.
 */

import { cabeceraApp, aviso } from "../core/componentes.js";
import { escaparHtml } from "../core/componentes.js";
import {
  obtener, transaccion, nuevoId,
} from "../core/datos.js";
import { usuarioActual, cerrarSesion } from "../core/sesion.js";
import { puede } from "../core/permisos.js";
import { contextoOperacion } from "../core/operacion.js";
import { alCambiarDatos } from "../core/datos.js";
import {
  formatearFecha, formatearHora, capitalizar,
  formatearFechaDia, formatearFechaSinDia,
} from "../core/formatos.js";
import {
  stockDe, crearMerma, aplicarMerma, MOTIVOS_MERMA,
} from "../reglas/inventario.js";
import { conciliarProducto, diferenciaSobrante } from "../reglas/conciliacion.js";
import { icono } from "../core/iconos.js";

const PESTAÑAS = [
  { id: "stock", titulo: "Stock", icono: "capas" },
  { id: "entregas", titulo: "Entregas a caja", icono: "llama" },
  { id: "mermas", titulo: "Mermas", icono: "alerta" },
  { id: "conciliacion", titulo: "Conciliación", icono: "doble-check" },
  { id: "alertas", titulo: "Alertas de stock", icono: "campana" },
  { id: "solicitudes", titulo: "Solicitudes al almacén", icono: "pedido" },
];

export function render() {
  const usuario = usuarioActual();
  const op = contextoOperacion();
  return `
    ${cabeceraApp("Almacén", usuario, { notificaciones: true })}
    <div class="app kb-app almacen kb-admin">
      <nav class="kb-sidebar kb-sidebar" aria-label="Pestañas de almacén">
        ${PESTAÑAS.map((p) => `
          <button class="kb-nav__item kb-nav__item ${p.id === "stock" ? "kb-nav__item--active" : ""}"
                  data-pestana="${p.id}" type="button" role="tab"
                  aria-current="${p.id === "stock" ? "page" : "false"}"
                  aria-selected="${p.id === "stock" ? "true" : "false"}">
            ${icono(p.icono, "kb-nav__icon")} <span>${escaparHtml(p.titulo)}</span>
          </button>`).join("")}
        <div class="kb-sidebar__footer">
          <button class="kb-btn kb-btn--ghost kb-btn--legacy kb-sidebar__close" type="button"
                  data-accion="cerrar-sesion" aria-label="Cerrar sesión">
            ${icono("salir")} <span>Cerrar sesión</span>
          </button>
          <p class="kb-sidebar__date">
            <strong>${capitalizar(formatearFechaDia(op.fecha))}</strong>
            ${formatearFechaSinDia(op.fecha)}
          </p>
        </div>
      </nav>
      <main class="kb-admin__content" id="almacen-contenido">
        ${seccionStock()}
      </main>
    </div>`;
}

/* ---------- helpers ---------- */

function productosConStock() {
  const productos = obtener("productos");
  const inventario = obtener("inventario");
  const ubicaciones = ["almacen", "caja-cerveza", "caja-tragos"];
  return productos.map((p) => {
    const stockPorUbicacion = {};
    for (const u of ubicaciones) {
      stockPorUbicacion[u] = stockDe(inventario, p.id, u);
    }
    return { producto: p, stock: stockPorUbicacion };
  });
}

/* ---------- secciones ---------- */

function seccionStock() {
  const filas = productosConStock();
  return `
    <section class="kb-admin__section" id="seccion-stock">
      <h2 class="kb-title">Stock</h2>
      <p class="kb-sub">Stock de cada producto por ubicación (almacén y cajas).</p>
      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-stock">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-stock" data-filtro-tabla="#tabla-stock" placeholder="Buscar producto o categoría…">
        </label>
      </div>
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-stock">
        <thead>
          <tr>
            <th>Producto</th><th>Categoría</th><th class="num">Almacén</th>
            <th class="num">Caja 1 · Cerveza</th><th class="num">Caja 2 · Tragos</th><th class="num">Total</th>
          </tr>
        </thead>
        <tbody>
          ${filas.map((f) => {
            const total = Object.values(f.stock).reduce((s, v) => s + v, 0);
            const categoria = obtener("categorias").find((c) => c.id === f.producto.categoriaId);
            return `
              <tr>
                <td data-label="Producto">${escaparHtml(f.producto.nombre)}</td>
                <td data-label="Categoría">${categoria ? escaparHtml(categoria.nombre) : "—"}</td>
                <td class="num" data-label="Almacén">${f.stock.almacen}</td>
                <td class="num" data-label="Caja 1 · Cerveza">${f.stock["caja-cerveza"]}</td>
                <td class="num" data-label="Caja 2 · Tragos">${f.stock["caja-tragos"]}</td>
                <td class="num" data-label="Total">${total}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>
      ${filas.length ? "" : `<div class="kb-empty">${icono("capas")}<strong>Sin stock</strong><span>Registra productos para ver su stock por ubicación.</span></div>`}
      <div class="kb-empty" data-sin-resultados hidden>${icono("buscar")}<strong>Sin coincidencias</strong><span>Prueba con otro nombre de producto.</span></div>
    </section>`;
}

function seccionEntregas() {
  const productos = obtener("productos");
  const cajas = obtener("cajas");
  const turnos = obtener("turnos");
  const usuario = usuarioActual();
  const turnoAbierto = turnos.find((t) => t.estado === "abierto");

  return `
    <section class="kb-admin__section" id="seccion-entregas">
      <h2 class="kb-title">Entregas a caja</h2>
      <p class="kb-sub">Registra la entrega de stock de almacén a una caja al abrir turno.</p>

      <div class="kb-card">
        <p class="kb-panel__title">Nueva entrega</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="ent-producto">Producto</label>
            <select class="kb-select" id="ent-producto" required>
              ${productos.map((p) => `<option value="${p.id}">${escaparHtml(p.nombre)}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="ent-cantidad">Cantidad</label>
            <input type="number" class="kb-input" id="ent-cantidad" min="1" value="1" required>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="ent-caja">Caja destino</label>
            <select class="kb-select" id="ent-caja" required>
              ${cajas.map((c) => `<option value="${c.id}">${escaparHtml(c.nombre)}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="ent-turno">Turno</label>
            <select class="kb-select" id="ent-turno" required>
              ${turnos.map((t) => {
                return `<option value="${t.id}" ${turnoAbierto && t.id === turnoAbierto.id ? "selected" : ""}>
                  ${t.cajaId} · ${t.estado} (${formatearFecha(t.abiertoEn)})
                </option>`;
              }).join("")}
            </select>
          </div>
          <div class="kb-field kb-field--wide">
            <label class="kb-label" for="ent-observacion">Observación</label>
            <input type="text" class="kb-input" id="ent-observacion" placeholder="Entrega de apertura de turno">
          </div>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="registrar-entrega">Registrar entrega</button>
            </div>
          </div>
        </div>
      </div>

      <h3 class="kb-admin__subtitle">Recibir sobrante de caja</h3>
      <p class="kb-sub">Registra el stock que vuelve de una caja al almacén al cerrar turno.</p>
      <div class="kb-card">
        <p class="kb-panel__title">Sobrante que regresa</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="dev-producto">Producto</label>
            <select class="kb-select" id="dev-producto" required>
              ${productos.map((p) => `<option value="${p.id}">${escaparHtml(p.nombre)}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="dev-cantidad">Cantidad</label>
            <input type="number" class="kb-input" id="dev-cantidad" min="1" value="1" required>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="dev-caja">Caja origen</label>
            <select class="kb-select" id="dev-caja" required>
              ${cajas.map((c) => `<option value="${c.id}">${escaparHtml(c.nombre)}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field kb-field--wide">
            <label class="kb-label" for="dev-observacion">Observación</label>
            <input type="text" class="kb-input" id="dev-observacion" placeholder="Sobrante de cierre de turno">
          </div>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="recibir-sobrante">Recibir sobrante</button>
            </div>
          </div>
        </div>
      </div>

      <h3 class="kb-admin__subtitle">Últimos movimientos</h3>
      ${movimientosRecientes().length ? `
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-movimientos">
        <thead>
          <tr>
            <th>Fecha</th><th>Producto</th><th class="num">Cantidad</th><th>Origen → Destino</th><th>Usuario</th>
          </tr>
        </thead>
        <tbody>
          ${movimientosRecientes().map((m) => {
            const producto = obtener("productos").find((p) => p.id === m.productoId) || {};
            const usuarioM = obtener("usuarios").find((u) => u.id === m.usuarioId) || {};
            return `
              <tr>
                <td data-label="Fecha">${formatearFecha(m.fecha)} ${formatearHora(m.fecha)}</td>
                <td data-label="Producto">${escaparHtml(producto.nombre || m.productoId)}</td>
                <td class="num" data-label="Cantidad">${m.cantidad}</td>
                <td data-label="Origen → Destino">${m.origen} → ${m.destino}</td>
                <td data-label="Usuario">${escaparHtml(usuarioM.nombre || m.usuarioId)}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>`
      : `<div class="kb-empty">${icono("camion")}<strong>Sin movimientos</strong><span>Las entregas y devoluciones aparecerán aquí.</span></div>`}
    </section>`;
}

function movimientosRecientes() {
  const movimientos = obtener("movimientosAlmacen");
  return [...movimientos].sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 10);
}

/**
 * Mueve stock de una ubicación a otra sin mutar la colección original.
 * Devuelve `{ok:false}` si el origen no tiene stock suficiente.
 */
function moverStock(inventario, productoId, origen, destino, cantidad) {
  const disponible = stockDe(inventario, productoId, origen);
  if (disponible < cantidad) {
    return {
      ok: false,
      motivo: `Stock insuficiente en ${origen}: hay ${disponible} y se intentan mover ${cantidad}.`,
    };
  }

  let restante = cantidad;
  const nuevo = inventario.map((registro) => {
    if (
      restante <= 0 ||
      registro.productoId !== productoId ||
      registro.ubicacion !== origen
    ) {
      return registro;
    }
    const actual = Number(registro.cantidad || 0);
    const descuento = Math.min(actual, restante);
    restante -= descuento;
    return { ...registro, cantidad: actual - descuento };
  });

  const registroDestino = nuevo.find(
    (registro) =>
      registro.productoId === productoId && registro.ubicacion === destino,
  );
  if (registroDestino) {
    registroDestino.cantidad = Number(registroDestino.cantidad || 0) + cantidad;
    return { ok: true, inventario: nuevo };
  }

  nuevo.push({
    id: nuevoId("inv"),
    productoId,
    ubicacion: destino,
    cantidad,
  });
  return { ok: true, inventario: nuevo };
}

function seccionMermas() {
  const productos = obtener("productos");
  const usuarios = obtener("usuarios");
  const mermas = obtener("mermas");
  const usuario = usuarioActual();

  return `
    <section class="kb-admin__section" id="seccion-mermas">
      <h2 class="kb-title">Mermas de almacén</h2>
      <p class="kb-sub">Registra una merma en almacén (rotura, vencimiento, pérdida).</p>

      <div class="kb-card">
        <p class="kb-panel__title">Nueva merma de almacén</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="merma-producto">Producto</label>
            <select class="kb-select" id="merma-producto" required>
              ${productos.map((p) => `<option value="${p.id}">${escaparHtml(p.nombre)}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="merma-cantidad">Cantidad</label>
            <input type="number" class="kb-input" id="merma-cantidad" min="1" value="1" required>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="merma-motivo">Motivo</label>
            <select class="kb-select" id="merma-motivo" required>
              ${MOTIVOS_MERMA.map((m) => `<option value="${m}">${escaparHtml(m)}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field kb-field--wide">
            <label class="kb-label" for="merma-observacion">Observación</label>
            <input type="text" class="kb-input" id="merma-observacion" placeholder="Ej. caja golpeada en almacén">
          </div>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--danger" type="button" data-accion="registrar-merma-almacen">Registrar merma</button>
            </div>
          </div>
        </div>
      </div>

      <h3 class="kb-admin__subtitle">Mermas de almacén registradas</h3>
      ${mermas.filter((m) => m.ubicacionTipo === "almacen").length ? `
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack" id="tabla-mermas-almacen">
        <thead>
          <tr>
            <th>Fecha</th><th>Producto</th><th class="num">Cantidad</th><th>Motivo</th><th>Registrado por</th>
          </tr>
        </thead>
        <tbody>
          ${mermas.filter((m) => m.ubicacionTipo === "almacen").map((m) => {
            const producto = obtener("productos").find((p) => p.id === m.productoId) || {};
            const u = usuarios.find((us) => us.id === m.registradoPor) || {};
            return `
              <tr>
                <td data-label="Fecha">${formatearFecha(m.fecha)} ${formatearHora(m.fecha)}</td>
                <td data-label="Producto">${escaparHtml(producto.nombre || m.productoId)}</td>
                <td class="num" data-label="Cantidad">${m.cantidad}</td>
                <td data-label="Motivo">${escaparHtml(m.motivo)}</td>
                <td data-label="Registrado por">${escaparHtml(u.nombre || m.registradoPor)}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>`
      : `<div class="kb-empty">${icono("merma")}<strong>Sin mermas</strong><span>Las mermas de almacén aparecerán aquí.</span></div>`}
    </section>`;
}

function filasConciliacion() {
  const productos = obtener("productos");
  const subpedidos = obtener("subpedidos");
  const mermas = obtener("mermas");
  const inventario = obtener("inventario");
  const movimientos = obtener("movimientosAlmacen");
  const cajas = obtener("cajas");
  const barras = obtener("barras");
  const turnos = obtener("turnos");

  return productos.map((producto) => {
    const actualAlmacen = stockDe(inventario, producto.id, "almacen");
    const inicialCajas = {};
    for (const caja of cajas) {
      const turno = turnos.find((t) => t.cajaId === caja.id && t.estado === "abierto");
      inicialCajas[caja.id] = turno?.conteoInicial?.[producto.id] ?? 0;
    }

    // Reconstruye el inicial de almacén a partir del stock actual y los
    // movimientos ya registrados, para aplicar la fórmula documentada.
    const conciliacion = conciliarProducto({
      productoId: producto.id,
      cajas: cajas.map((c) => c.id),
      inicial: { almacen: actualAlmacen, ...inicialCajas },
      movimientos,
      subpedidos,
      mermas,
      barras,
      actual: { almacen: actualAlmacen },
    });
    const almacen = conciliacion.almacen;
    const iniciarAlmacen = actualAlmacen + almacen.entregado - almacen.devuelto + almacen.merma - almacen.ingreso;
    const esperado = iniciarAlmacen - almacen.entregado + almacen.devuelto - almacen.merma + almacen.ingreso;

    return {
      producto,
      inicial: iniciarAlmacen,
      actual: actualAlmacen,
      entregado: almacen.entregado,
      devuelto: almacen.devuelto,
      vendido: conciliacion.totales.vendido,
      mermaCaja: conciliacion.totales.mermaCaja,
      mermaAlmacen: conciliacion.totales.mermaAlmacen,
      esperado,
    };
  });
}

function seccionConciliacion() {
  const filas = filasConciliacion();

  return `
    <section class="kb-admin__section" id="seccion-conciliacion">
      <h2 class="kb-title">Conciliación</h2>
      <p class="kb-sub">Por producto: inicial → entregado → vendido → merma → devuelto → sobrante esperado. Captura el sobrante contado para ver la diferencia.</p>
      <div class="kb-report__head">
        <img src="${escaparHtml(obtener("config")?.logo || "assets/img/logo.png")}" alt="" width="40" height="40">
        <div>
          <strong>${escaparHtml(obtener("config")?.nombre || "Kokobombo Tarapoto")} · Almacén</strong>
          <span>${capitalizar(formatearFechaDia(contextoOperacion().fecha))} ${formatearFechaSinDia(contextoOperacion().fecha)}</span>
        </div>
      </div>
      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-conciliacion">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-conciliacion" data-filtro-tabla="#tabla-conciliacion" placeholder="Buscar producto en la conciliación…">
        </label>
      </div>
      ${filas.length ? `
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack kb-table--compact" id="tabla-conciliacion">
        <thead>
          <tr>
            <th>Producto</th><th class="num">Inicial</th><th class="num">Entregado</th><th class="num">Vendido</th>
            <th class="num">Merma caja</th><th class="num">Merma almacén</th><th class="num">Devuelto</th><th class="num">Esperado</th><th class="num">Contado</th><th class="num">Diferencia</th>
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
              <td data-label="Contado">
                <input type="number" class="kb-input"
                       data-producto-id="${f.producto.id}" value="${f.actual}" min="0"
                       aria-label="Contado de ${escaparHtml(f.producto.nombre)}">
              </td>
              <td class="num" data-label="Diferencia" data-producto-id="${f.producto.id}" data-signo="cero">—</td>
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
            <td class="num" data-label="Contado">${filas.reduce((s, f) => s + Number(f.actual || 0), 0)}</td>
            <td class="num" data-label="Diferencia" data-signo="cero">—</td>
          </tr>
        </tfoot>
      </table></div>`
      : `<div class="kb-empty">${icono("doble-check")}<strong>Sin productos</strong><span>Agrega productos para conciliar el almacén.</span></div>`}
      <div class="kb-actions">
        <button class="kb-btn kb-btn--primary" type="button" data-accion="guardar-conteo">Calcular diferencias</button>
      </div>
      <p class="kb-admin__note">
        ${icono("alerta")} La diferencia = contado − esperado. Rojo = faltante, verde = sobrante.
      </p>
    </section>`;
}

/* ---------- Alertas de stock bajo mínimo ---------- */

function productosConAlerta() {
  const productos = obtener("productos");
  const inventario = obtener("inventario");
  return productos
    .filter((p) => p.activo)
    .map((p) => {
      const stockAlmacen = stockDe(inventario, p.id, "almacen");
      const minStock = Number(p.minStock || 0);
      const maxStock = Number(p.maxStock || 0);
      const tieneMinimo = minStock > 0;
      const tieneMaximo = maxStock > 0;
      const debajoMinimo = tieneMinimo && stockAlmacen < minStock;
      const sobreMaximo = tieneMaximo && stockAlmacen > maxStock;
      return {
        producto: p,
        stockAlmacen,
        minStock,
        maxStock,
        debajoMinimo,
        sobreMaximo,
        necesitaReposicion: debajoMinimo,
      };
    })
    .filter((a) => a.debajoMinimo || a.sobreMaximo)
    .sort((a, b) => {
      if (a.debajoMinimo && !b.debajoMinimo) return -1;
      if (!a.debajoMinimo && b.debajoMinimo) return 1;
      return a.stockAlmacen - b.stockAlmacen;
    });
}

function seccionAlertas() {
  const alertas = productosConAlerta();
  const productos = obtener("productos");
  const usuario = usuarioActual();

  return `
    <section class="kb-admin__section" id="seccion-alertas">
      <h2 class="kb-title">Alertas de stock</h2>
      <p class="kb-sub">Productos del almacén por debajo del mínimo de relleno o por encima del máximo.</p>

      <div class="kb-toolbar">
        <label class="kb-search" for="buscar-alertas">
          ${icono("buscar")}
          <input class="kb-input" type="search" id="buscar-alertas" data-filtro-tabla="#tabla-alertas" placeholder="Buscar producto…">
        </label>
        ${alertas.length ? `
        <div class="kb-actions">
          <button class="kb-btn kb-btn--primary" type="button" data-accion="solicitar-reposicion-todos">Solicitar reposición de todos</button>
        </div>` : ""}
      </div>

      ${alertas.length ? `
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack kb-table--compact" id="tabla-alertas">
        <thead>
          <tr>
            <th>Producto</th><th class="num">Stock almacén</th><th class="num">Mínimo</th><th class="num">Máximo</th><th>Estado</th><th class="num">A sugerir</th><th>Acción</th>
          </tr>
        </thead>
        <tbody>
          ${alertas.map((a) => {
            const sugerir = Math.max(0, a.maxStock - a.stockAlmacen);
            const estadoHtml = a.debajoMinimo
              ? `<span class="etiqueta etiqueta--pendiente-cobro">${icono("campana")} Por debajo del mínimo</span>`
              : `<span class="etiqueta etiqueta--creado">${icono("capas")} Por encima del máximo</span>`;
            return `
              <tr>
                <td data-label="Producto">${escaparHtml(a.producto.nombre)}</td>
                <td class="num" data-label="Stock almacén">${a.stockAlmacen}</td>
                <td class="num" data-label="Mínimo">${a.minStock}</td>
                <td class="num" data-label="Máximo">${a.maxStock}</td>
                <td data-label="Estado">${estadoHtml}</td>
                <td class="num" data-label="A sugerir">
                  <input type="number" class="kb-input kb-input--small" data-producto-id="${a.producto.id}" min="0" value="${sugerir}">
                </td>
                <td data-label="Acción">
                  ${a.debajoMinimo ? `
                    <button class="kb-btn kb-btn--ghost kb-btn--sm" type="button" data-accion="solicitar-reposicion" data-producto-id="${a.producto.id}" data-stock="${a.stockAlmacen}" data-min="${a.minStock}" data-max="${a.maxStock}">
                      ${icono("pedido")} Solicitar
                    </button>` : `
                    <button class="kb-btn kb-btn--ghost kb-btn--sm" type="button" disabled>
                      ${icono("equis")} Sin acción
                    </button>`}
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>` : `
      <div class="kb-empty">${icono("capas")}<strong>Sin alertas</strong><span>Todos los productos del almacén están dentro de sus mínimos y máximos.</span></div>`}

      <div class="kb-admin__note">
        ${icono("alerta")} Un producto genera alerta cuando su stock en almacén está por debajo de su <strong>mínimo de relleno</strong> o por encima de su <strong>máximo</strong>. Configura los mínimos en cada producto para activar las notificaciones.
      </div>
    </section>`;
}

/* ---------- Solicitudes al almacén (flujo de reposición) ---------- */

function solicitudesAlmacen() {
  return obtener("solicitudesAlmacen");
}

function seccionSolicitudes() {
  const solicitudes = solicitudesAlmacen();
  const productos = obtener("productos");
  const cajas = obtener("cajas");
  const barras = obtener("barras");
  const usuario = usuarioActual();
  const puedeGestionar = puede(usuario, "gestionar-solicitudes");

  return `
    <section class="kb-admin__section" id="seccion-solicitudes">
      <h2 class="kb-title">Solicitudes al almacén</h2>
      <p class="kb-sub">Flujo de reposición: una caja o barra solicita productos y el almacén aprueba o rechaza.</p>

      <div class="kb-card">
        <p class="kb-panel__title">Nueva solicitud de reposición</p>
        <div class="kb-form">
          <div class="kb-field">
            <label class="kb-label" for="sol-producto">Producto</label>
            <select class="kb-select" id="sol-producto" required>
              ${productos.filter((p) => p.activo).map((p) => `<option value="${p.id}">${escaparHtml(p.nombre)}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="sol-cantidad">Cantidad</label>
            <input type="number" class="kb-input" id="sol-cantidad" min="1" value="1" required>
          </div>
          <div class="kb-field">
            <label class="kb-label" for="sol-destino">Destino (caja o barra)</label>
            <select class="kb-select" id="sol-destino" required>
              <option value="">Seleccionar destino…</option>
              ${cajas.map((c) => `<option value="caja:${c.id}">Caja · ${escaparHtml(c.nombre)}</option>`).join("")}
              ${barras.map((b) => `<option value="barra:${b.id}">Barra · ${escaparHtml(b.nombre)}</option>`).join("")}
            </select>
          </div>
          <div class="kb-field kb-field--wide">
            <label class="kb-label" for="sol-observacion">Observación</label>
            <input type="text" class="kb-input" id="sol-observacion" placeholder="Reposición de stock bajo mínimo">
          </div>
          <div class="kb-field kb-field--wide">
            <div class="kb-actions">
              <button class="kb-btn kb-btn--primary" type="button" data-accion="crear-solicitud-almacen">Crear solicitud</button>
            </div>
          </div>
        </div>
      </div>

      <h3 class="kb-admin__subtitle">Solicitudes registradas</h3>
      ${solicitudes.length ? `
      <div class="kb-tablewrap"><table class="kb-table kb-table--stack kb-table--compact" id="tabla-solicitudes">
        <thead>
          <tr>
            <th>Fecha</th><th>Producto</th><th class="num">Cantidad</th><th>Destino</th><th>Solicitado por</th><th>Estado</th><th>Acción</th>
          </tr>
        </thead>
        <tbody>
          ${solicitudes.map((s) => {
            const producto = productos.find((p) => p.id === s.productoId) || {};
            const solicitante = obtener("usuarios").find((u) => u.id === s.solicitadoPor) || {};
            const estadoClase = s.estado === "pendiente" ? "etiqueta--pendiente-cobro" : s.estado === "aprobada" ? "etiqueta--confirmada" : "etiqueta--cancelado";
            const estadoTexto = s.estado === "pendiente" ? "Pendiente" : s.estado === "aprobada" ? "Aprobada" : "Rechazada";
            let accionHtml = "";
            if (s.estado === "pendiente" && puedeGestionar) {
              accionHtml = `
                <button class="kb-btn kb-btn--ghost kb-btn--sm" type="button" data-accion="aprobar-solicitud" data-solicitud-id="${s.id}">${icono("doble-check")} Aprobar</button>
                <button class="kb-btn kb-btn--ghost kb-btn--sm" type="button" data-accion="rechazar-solicitud" data-solicitud-id="${s.id}">${icono("equis")} Rechazar</button>`;
            } else if (s.estado === "pendiente") {
              accionHtml = `<span class="texto-muted">Esperando aprobación</span>`;
            } else if (s.estado === "aprobada") {
              accionHtml = `<span class="texto-muted">Entregada al destino</span>`;
            } else {
              accionHtml = `<span class="texto-muted">Rechazada</span>`;
            }
            return `
              <tr>
                <td data-label="Fecha">${formatearFecha(s.fecha)} ${formatearHora(s.fecha)}</td>
                <td data-label="Producto">${escaparHtml(producto.nombre || s.productoId)}</td>
                <td class="num" data-label="Cantidad">${s.cantidad}</td>
                <td data-label="Destino">${escaparHtml(s.destinoEtiqueta || s.destino)}</td>
                <td data-label="Solicitado por">${escaparHtml(solicitante.nombre || s.solicitadoPor)}</td>
                <td data-label="Estado"><span class="etiqueta ${estadoClase}">${estadoTexto}</span></td>
                <td data-label="Acción">${accionHtml}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table></div>` : `
      <div class="kb-empty">${icono("pedido")}<strong>Sin solicitudes</strong><span>Las solicitudes de reposición aparecerán aquí.</span></div>`}
      ${puedeGestionar ? "" : `<p class="kb-admin__note">${icono("alerta")} Solo el personal de almacén puede aprobar o rechazar solicitudes.</p>`}
    </section>`;
}

/* ---------- montar ---------- */

export function montar(contenedor) {
  const usuario = usuarioActual();
  const seccionContenedor = contenedor.querySelector("#almacen-contenido");
  if (!usuario || !seccionContenedor) return undefined;

  let pestanaActiva = "stock";

  function renderPestana(id) {
    pestanaActiva = id;
    const html = {
      stock: seccionStock(),
      entregas: seccionEntregas(),
      mermas: seccionMermas(),
      conciliacion: seccionConciliacion(),
      alertas: seccionAlertas(),
      solicitudes: seccionSolicitudes(),
    }[id];
    seccionContenedor.innerHTML = html;
    contenedor.querySelectorAll(".kb-nav__item").forEach((t) => {
      const activa = t.dataset.pestana === id;
      t.setAttribute("aria-selected", String(activa));
      t.setAttribute("aria-current", activa ? "page" : "false");
      t.classList.toggle("kb-nav__item--active", activa);
    });
  }

  function manejarClick(evento) {
    const tab = evento.target.closest("[data-pestana]");
    if (tab) {
      renderPestana(tab.dataset.pestana);
      return;
    }

    if (evento.target.matches("[data-accion='cerrar-sesion']")) {
      cerrarSesion();
      return;
    }

    // Registrar entrega de almacén a caja.
    if (evento.target.matches("[data-accion='registrar-entrega']")) {
      const formRoot = contenedor.querySelector("#seccion-entregas");
      const productoId = formRoot.querySelector("#ent-producto").value;
      const cantidad = Number(formRoot.querySelector("#ent-cantidad").value);
      const cajaId = formRoot.querySelector("#ent-caja").value;
      const turnoId = formRoot.querySelector("#ent-turno").value;
      const observacion = formRoot.querySelector("#ent-observacion").value;

      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        aviso("La cantidad debe ser un entero mayor que cero.", { tipo: "error" });
        return;
      }

      const movimiento = {
        id: nuevoId("mov"),
        tipo: "entrega",
        productoId,
        cantidad,
        origen: "almacen",
        destino: cajaId,
        fecha: new Date().toISOString(),
        usuarioId: usuario.id,
        turnoId,
        observacion,
      };

      try {
        transaccion((datos) => {
          const resultado = moverStock(
            datos.inventario, productoId, "almacen", cajaId, cantidad,
          );
          if (!resultado.ok) throw new Error(resultado.motivo);
          datos.inventario = resultado.inventario;
          datos.movimientosAlmacen.push(movimiento);
        });
      } catch (error) {
        aviso(error.message, { tipo: "error" });
        return;
      }

      aviso("Entrega registrada.", { tipo: "exito" });
      renderPestana("entregas");
      return;
    }

    // Recibir sobrante que vuelve de una caja al almacén.
    if (evento.target.matches("[data-accion='recibir-sobrante']")) {
      const formRoot = contenedor.querySelector("#seccion-entregas");
      const productoId = formRoot.querySelector("#dev-producto").value;
      const cantidad = Number(formRoot.querySelector("#dev-cantidad").value);
      const cajaId = formRoot.querySelector("#dev-caja").value;
      const observacion = formRoot.querySelector("#dev-observacion").value;

      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        aviso("La cantidad debe ser un entero mayor que cero.", { tipo: "error" });
        return;
      }

      const movimiento = {
        id: nuevoId("mov"),
        tipo: "devolucion",
        productoId,
        cantidad,
        origen: cajaId,
        destino: "almacen",
        fecha: new Date().toISOString(),
        usuarioId: usuario.id,
        turnoId: null,
        observacion,
      };

      try {
        transaccion((datos) => {
          const resultado = moverStock(
            datos.inventario, productoId, cajaId, "almacen", cantidad,
          );
          if (!resultado.ok) throw new Error(resultado.motivo);
          datos.inventario = resultado.inventario;
          datos.movimientosAlmacen.push(movimiento);
        });
      } catch (error) {
        aviso(error.message, { tipo: "error" });
        return;
      }

      aviso("Sobrante recibido en almacén.", { tipo: "exito" });
      renderPestana("entregas");
      return;
    }

    // Registrar merma de almacén.
    if (evento.target.matches("[data-accion='registrar-merma-almacen']")) {
      const formRoot = contenedor.querySelector("#seccion-mermas");
      const productoId = formRoot.querySelector("#merma-producto").value;
      const cantidad = Number(formRoot.querySelector("#merma-cantidad").value);
      const motivo = formRoot.querySelector("#merma-motivo").value;
      const observacion = formRoot.querySelector("#merma-observacion").value;
      const turnos = obtener("turnos");
      const turnoAbierto = turnos.find((t) => t.estado === "abierto");

      const merma = crearMerma({
        id: nuevoId("merma"),
        productoId,
        cantidad,
        motivo,
        observacion,
        usuarioId: usuario.id,
        ubicacionTipo: "almacen",
        ubicacionId: "almacen",
        fecha: new Date().toISOString(),
        turnoId: turnoAbierto ? turnoAbierto.id : null,
        pedidoId: null,
        confirmadoPor: null,
      });

      const resultado = aplicarMerma(obtener("inventario"), merma, { barras: obtener("barras") });
      if (!resultado.ok) {
        aviso(resultado.motivo, { tipo: "error" });
        return;
      }

      transaccion((datos) => {
        datos.mermas.push(merma);
        datos.inventario = resultado.inventario;
      });

      aviso("Merma registrada y descontada del almacén.", { tipo: "exito" });
      renderPestana("mermas");
      return;
    }

    // Guardar conteo de conciliación.
    if (evento.target.matches("[data-accion='guardar-conteo']")) {
      const actual = {};
      contenedor.querySelectorAll("#tabla-conciliacion input[data-producto-id]").forEach((input) => {
        actual[input.dataset.productoId] = Number(input.value || 0);
      });

      let diferencias = 0;
      for (const fila of filasConciliacion()) {
        const contado = actual[fila.producto.id] ?? fila.actual;
        const diferencia = diferenciaSobrante(contado, fila.esperado);
        const celda = contenedor.querySelector(`#tabla-conciliacion td[data-producto-id="${fila.producto.id}"]`);
        if (celda) {
          celda.textContent = diferencia;
          celda.className = "num";
          celda.dataset.signo = diferencia < 0 ? "neg" : diferencia > 0 ? "pos" : "cero";
        }
        if (diferencia !== 0) diferencias += 1;
      }

      aviso(diferencias === 0 ? "Todo cuadra. Sin diferencias." : `${diferencias} producto(s) con diferencia.`, { tipo: diferencias === 0 ? "exito" : "info" });
      return;
    }

    // Solicitar reposición de un producto desde la tabla de alertas.
    if (evento.target.matches("[data-accion='solicitar-reposicion']")) {
      const btn = evento.target;
      const productoId = btn.dataset.productoId;
      const stock = Number(btn.dataset.stock || 0);
      const min = Number(btn.dataset.min || 0);
      const max = Number(btn.dataset.max || 0);
      const sugerir = Math.max(0, max - stock);

      const contenedorSeccion = contenedor.querySelector("#seccion-alertas");
      const inputCantidad = contenedorSeccion.querySelector(`input[data-producto-id="${productoId}"]`);
      const cantidad = inputCantidad ? Number(inputCantidad.value || 0) : sugerir;

      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        aviso("La cantidad debe ser un entero mayor que cero.", { tipo: "error" });
        return;
      }

      const solicitud = {
        id: nuevoId("sol"),
        productoId,
        cantidad,
        destino: "almacen",
        destinoEtiqueta: "Almacén · compra",
        tipo: "compra",
        solicitadoPor: usuario.id,
        fecha: new Date().toISOString(),
        estado: "pendiente",
        aprobadoPor: null,
        fechaAprobacion: null,
        observacion: "Reposición de almacén desde alertas de stock",
      };

      transaccion((datos) => {
        datos.solicitudesAlmacen.push(solicitud);
      });

      aviso("Solicitud de reposición creada.", { tipo: "exito" });
      renderPestana("alertas");
      return;
    }

    // Solicitar reposición de todos los productos con alerta.
    if (evento.target.matches("[data-accion='solicitar-reposicion-todos']")) {
      const alertas = productosConAlerta();
      const pendientes = alertas.filter((a) => a.debajoMinimo);
      if (!pendientes.length) {
        aviso("No hay productos que requieran reposición.", { tipo: "info" });
        return;
      }

      const solicitudes = pendientes.map((a) => {
        const sugerir = Math.max(0, a.maxStock - a.stockAlmacen);
        return {
          id: nuevoId("sol"),
          productoId: a.producto.id,
          cantidad: sugerir,
          destino: "almacen",
          destinoEtiqueta: "Almacén · compra",
          tipo: "compra",
          solicitadoPor: usuario.id,
          fecha: new Date().toISOString(),
          estado: "pendiente",
          aprobadoPor: null,
          fechaAprobacion: null,
          observacion: "Reposición de almacén desde alertas de stock",
        };
      });

      transaccion((datos) => {
        datos.solicitudesAlmacen.push(...solicitudes);
      });

      aviso(`${solicitudes.length} solicitud(es) de reposición creada(s).`, { tipo: "exito" });
      renderPestana("alertas");
      return;
    }

    // Crear solicitud de reposición desde el formulario.
    if (evento.target.matches("[data-accion='crear-solicitud-almacen']")) {
      const formRoot = contenedor.querySelector("#seccion-solicitudes");
      const productoId = formRoot.querySelector("#sol-producto").value;
      const cantidad = Number(formRoot.querySelector("#sol-cantidad").value);
      const destinoRaw = formRoot.querySelector("#sol-destino").value;
      const observacion = formRoot.querySelector("#sol-observacion").value;

      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        aviso("La cantidad debe ser un entero mayor que cero.", { tipo: "error" });
        return;
      }
      if (!destinoRaw) {
        aviso("Selecciona un destino (caja o barra).", { tipo: "error" });
        return;
      }

      const [tipo, id] = destinoRaw.split(":");
      let destinoEtiqueta = "";
      if (tipo === "caja") {
        const c = obtener("cajas").find((ca) => ca.id === id);
        destinoEtiqueta = c ? `Caja · ${c.nombre}` : `Caja · ${id}`;
      } else if (tipo === "barra") {
        const b = obtener("barras").find((ba) => ba.id === id);
        destinoEtiqueta = b ? `Barra · ${b.nombre}` : `Barra · ${id}`;
      }

      const solicitud = {
        id: nuevoId("sol"),
        productoId,
        cantidad,
        destino: id,
        destinoEtiqueta,
        solicitadoPor: usuario.id,
        fecha: new Date().toISOString(),
        estado: "pendiente",
        aprobadoPor: null,
        fechaAprobacion: null,
        observacion,
      };

      transaccion((datos) => {
        datos.solicitudesAlmacen.push(solicitud);
      });

      aviso("Solicitud de reposición creada.", { tipo: "exito" });
      renderPestana("solicitudes");
      return;
    }

    // Aprobar solicitud: repone el almacén (compra) o entrega stock a la caja/barra.
    if (evento.target.matches("[data-accion='aprobar-solicitud']")) {
      const solicitudId = evento.target.dataset.solicitudId;
      let esCompra = false;
      try {
        transaccion((datos) => {
          const solicitud = datos.solicitudesAlmacen.find((s) => s.id === solicitudId);
          if (!solicitud) throw new Error("Solicitud no encontrada.");
          if (solicitud.estado !== "pendiente") throw new Error("La solicitud ya fue procesada.");

          esCompra = solicitud.tipo === "compra" || solicitud.destino === "almacen";
          const ahora = new Date().toISOString();
          let movimiento;

          if (esCompra) {
            // Reposición de almacén: entra stock nuevo (compra recibida).
            const registro = datos.inventario.find(
              (r) => r.productoId === solicitud.productoId && r.ubicacion === "almacen",
            );
            if (registro) {
              registro.cantidad = Number(registro.cantidad || 0) + Number(solicitud.cantidad);
            } else {
              datos.inventario.push({
                id: nuevoId("inv"),
                productoId: solicitud.productoId,
                ubicacion: "almacen",
                cantidad: Number(solicitud.cantidad),
              });
            }
            movimiento = {
              id: nuevoId("mov"),
              tipo: "ingreso",
              productoId: solicitud.productoId,
              cantidad: solicitud.cantidad,
              origen: "proveedor",
              destino: "almacen",
              fecha: ahora,
              usuarioId: usuario.id,
              turnoId: null,
              observacion: `Compra recibida de solicitud ${solicitud.id}. ${solicitud.observacion || ""}`.trim(),
            };
          } else {
            const resultado = moverStock(
              datos.inventario, solicitud.productoId, "almacen", solicitud.destino, solicitud.cantidad,
            );
            if (!resultado.ok) throw new Error(resultado.motivo);
            datos.inventario = resultado.inventario;
            movimiento = {
              id: nuevoId("mov"),
              tipo: "entrega",
              productoId: solicitud.productoId,
              cantidad: solicitud.cantidad,
              origen: "almacen",
              destino: solicitud.destino,
              fecha: ahora,
              usuarioId: usuario.id,
              turnoId: null,
              observacion: `Entrega aprobada de solicitud ${solicitud.id}. ${solicitud.observacion || ""}`.trim(),
            };
          }
          datos.movimientosAlmacen.push(movimiento);

          solicitud.estado = "aprobada";
          solicitud.aprobadoPor = usuario.id;
          solicitud.fechaAprobacion = ahora;
        });
      } catch (error) {
        aviso(error.message, { tipo: "error" });
        return;
      }
      aviso(
        esCompra
          ? "Compra recibida: stock de almacén actualizado."
          : "Solicitud aprobada y entrega registrada.",
        { tipo: "exito" },
      );
      renderPestana("solicitudes");
      return;
    }

    // Rechazar solicitud.
    if (evento.target.matches("[data-accion='rechazar-solicitud']")) {
      const solicitudId = evento.target.dataset.solicitudId;
      transaccion((datos) => {
        const solicitud = datos.solicitudesAlmacen.find((s) => s.id === solicitudId);
        if (!solicitud) throw new Error("Solicitud no encontrada.");
        if (solicitud.estado !== "pendiente") throw new Error("La solicitud ya fue procesada.");
        solicitud.estado = "rechazada";
        solicitud.aprobadoPor = usuario.id;
        solicitud.fechaAprobacion = new Date().toISOString();
      });
      aviso("Solicitud rechazada.", { tipo: "exito" });
      renderPestana("solicitudes");
      return;
    }
  }

  contenedor.addEventListener("click", manejarClick);

  renderPestana("stock");

  // Mantiene las pestañas sincronizadas cuando cambian los datos (incluye
  // otras pestañas del navegador vía BroadcastChannel).
  const baja = alCambiarDatos(() => {
    renderPestana(pestanaActiva);
  });

  return () => {
    baja();
    contenedor.removeEventListener("click", manejarClick);
  };
}
