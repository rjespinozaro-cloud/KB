/**
 * Vista de Caja (Fase 4 / Etapa 3).
 *
 * Flujo:
 *   Cola de cobros pendientes de SU caja -> detalle del subpedido ->
 *   confirmar cobro (POS o efectivo) -> pasa a la barra vinculada.
 *
 * Además gestiona: ajustes (diferencias por modificación tras el cobro),
 * mermas de la caja, reporte de caja y apertura/cierre de turno.
 *
 * Todas las reglas viven en /js/reglas; esta vista solo pinta y llama a datos.js.
 */

import { cabeceraApp, aviso, escaparHtml } from "../core/componentes.js";
import { obtener, guardarColeccion, actualizarColeccion, transaccion, nuevoId, alCambiarDatos } from "../core/datos.js";
import { usuarioActual } from "../core/sesion.js";
import { puede } from "../core/permisos.js";
import { contextoOperacion } from "../core/operacion.js";
import { recargarRuta } from "../core/router.js";
import { formatearMoneda, formatearFecha, formatearHora, capitalizar, formatearFechaDia, formatearFechaSinDia } from "../core/formatos.js";
import { estaCobrado, avanzarEstado } from "../reglas/estados.js";
import { icono } from "../core/iconos.js";
import { calcularAjuste } from "../reglas/montos.js";
import { aplicarMerma, crearMerma, MOTIVOS_MERMA } from "../reglas/inventario.js";
import { reporteCaja } from "../reglas/reportes.js";
import { timestampEnFecha } from "../reglas/fechas.js";

export function render() {
  const op = contextoOperacion();
  const usuario = usuarioActual();
  const cajaId = usuario?.cajaId;
  const cajas = obtener("cajas");
  const caja = cajas.find((c) => c.id === cajaId) || {};
  const categorias = obtener("categorias");
  const productos = obtener("productos");
  const subpedidos = obtener("subpedidos");
  const cobros = obtener("cobros");
  const turnos = obtener("turnos");
  const mermas = obtener("mermas");
  const inventario = obtener("inventario");
  const barras = obtener("barras");
  const movimientos = obtener("movimientosAlmacen");

  const subPendientes = subpedidos.filter((s) => s.cajaId === cajaId && s.estado === "pendiente-cobro");
  const turnoAbierto = turnos.find((t) => t.cajaId === cajaId && t.estado === "abierto");
  const reporte = reporteCaja({
    cajaId,
    fecha: op.fecha,
    productos,
    categorias,
    inventario,
    movimientos,
    subpedidos,
    cobros,
    mermas,
    turnos,
    barras,
  });

  return `
    ${cabeceraApp(`Caja · ${caja.nombre || cajaId || "sin asignar"}`, usuario)}
    <div class="app kb-app caja-app">
      <main class="contenido caja" id="contenido">
        ${turnoAbierto ? "" : turnoCerradoHTML(cajaId, usuario)}
        <div class="kb-caja__row kb-split">
          <section class="kb-card kb-card--tarjeta kb-caja__queue kb-reveal" style="--i:0">
            <div class="kb-caja__header">
              <h2 class="kb-title">Cola de cobros</h2>
              <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
              <p class="kb-sub">${cajaId ? `Cobros de ${escaparHtml(caja.nombre)}` : "Sin caja asignada a este usuario."}</p>
            </div>
            ${turnoAbierto ? subpedidosPendientesHTML(subPendientes, productos, categorias) : ""}
          </section>

          <section class="kb-card kb-card--tarjeta kb-caja__detail kb-reveal" style="--i:1">
            <div class="kb-caja__header">
              <h2 class="kb-title">Detalle y cobro</h2>
              <p class="kb-sub">Selecciona un subpedido de la cola para confirmar el cobro.</p>
            </div>
            <div id="caja-detalle-vacio" class="kb-caja__vacio">
              ${icono("moneda")} Selecciona un subpedido pendiente.
            </div>
            <div id="caja-detalle-contenido" class="kb-caja__detail--hidden"></div>
          </section>
        </div>

        <section class="kb-card kb-card--tarjeta kb-caja__summary kb-reveal" style="--i:2">
          <div class="kb-caja__header">
            <h2 class="kb-title">Resumen del turno</h2>
            <p class="kb-sub">Montos cobrados por método de pago y por categoría.</p>
          </div>
          <div class="kb-tablewrap">
            <table class="kb-table kb-table--stack" id="tabla-resumen-caja">
              <thead>
                <tr><th>Concepto</th><th class="num">Monto</th></tr>
              </thead>
              <tbody>
                <tr><td data-label="Concepto">POS</td><td class="num" data-label="Monto">${formatearMoneda(reporte.porMetodo.POS || 0)}</td></tr>
                <tr><td data-label="Concepto">Efectivo</td><td class="num" data-label="Monto">${formatearMoneda(reporte.porMetodo.efectivo || 0)}</td></tr>
                ${Object.entries(reporte.porCategoria).map(([catId, monto]) => {
                  const cat = categorias.find((c) => c.id === catId);
                  return `<tr><td data-label="Concepto">${escaparHtml(cat ? cat.nombre : catId)}</td><td class="num" data-label="Monto">${formatearMoneda(monto)}</td></tr>`;
                }).join("")}
              </tbody>
              <tfoot>
                <tr><td data-label="Concepto">Total cobrado</td><td class="num" data-label="Monto">${formatearMoneda(reporte.totalVendido)}</td></tr>
              </tfoot>
            </table>
          </div>
          <div class="kb-caja__actions">
            <button class="kb-btn kb-btn--primary kb-caja__btn" data-accion="abrir-mermas" type="button">Registrar merma</button>
            <button class="kb-btn kb-btn--ghost kb-caja__btn" data-accion="abrir-ajustes" type="button">Ajustes pendientes</button>
            <button class="kb-btn kb-btn--ghost kb-caja__btn" data-accion="imprimir-reporte" type="button" aria-label="Imprimir reporte">${icono("ver")} Imprimir</button>
            <button class="kb-btn kb-btn--danger kb-caja__btn" data-accion="cerrar-turno" type="button" ${turnoAbierto ? "" : "disabled"}>Cerrar turno</button>
          </div>
        </section>

        ${reporteCajaHTML(reporte, categorias, op)}
      </main>
    </div>

    <dialog class="modal" id="modal-cobro">
      <div class="modal__dialogo">
        <div class="modal__cabecera">
          <h3 class="kb-title">Confirmar cobro</h3>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" data-cerrar-modal type="button" aria-label="Cerrar">${icono("equis")}</button>
        </div>
        <div class="modal__cuerpo">
          <p class="kb-sub" id="modal-cobro-subpedido"></p>
          <p id="modal-cobro-monto-total" class="kb-total" data-monto="0" style="font-size: clamp(1.75rem, 5vw, 2.5rem); margin: var(--e-2) 0;"></p>
          <div class="kb-field">
            <span class="kb-label">POS (tarjeta)</span>
            <input type="number" class="kb-input" id="modal-cobro-monto-pos" min="0" step="0.01" value="0">
            <span class="kb-sub" id="modal-cobro-pos-restante"></span>
          </div>
          <div class="kb-field">
            <span class="kb-label">Efectivo</span>
            <input type="number" class="kb-input" id="modal-cobro-monto-efectivo" min="0" step="0.01" value="0">
            <span class="kb-sub" id="modal-cobro-efectivo-restante"></span>
          </div>
          <div class="kb-field kb-field--wide">
            <span class="kb-label">Efectivo recibido del cliente (contado)</span>
            <input type="number" class="kb-input" id="modal-cobro-efectivo-contado" min="0" step="0.01" value="0">
            <span class="kb-sub kb-caja__cambio" id="modal-cobro-cambio">Cambio: S/ 0.00</span>
          </div>
          <p id="modal-cobro-error" class="kb-sub" style="color: var(--danger); min-height: 1.2em;"></p>
          <input type="hidden" id="modal-cobro-subpedido-id" value="">
        </div>
        <div class="modal__pie">
          <button class="kb-btn kb-btn--ghost" data-cerrar-modal type="button">Cancelar</button>
          <button class="kb-btn kb-btn--primary" id="modal-cobro-confirmar" type="button">Confirmar cobro</button>
        </div>
      </div>
    </dialog>

    <dialog class="modal" id="modal-merma">
      <div class="modal__dialogo">
        <div class="modal__cabecera">
          <h3 class="kb-title">Registrar merma</h3>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" data-cerrar-modal type="button" aria-label="Cerrar">${icono("equis")}</button>
        </div>
        <div class="modal__cuerpo">
          <form id="form-merma" class="kb-form">
            <div class="kb-field">
              <label class="kb-label" for="merma-producto">Producto</label>
              <select class="kb-select" id="merma-producto" name="producto" required></select>
            </div>
            <div class="kb-field">
              <label class="kb-label" for="merma-cantidad">Cantidad</label>
              <input type="number" class="kb-input" id="merma-cantidad" name="cantidad" min="1" value="1" required>
            </div>
            <div class="kb-field">
              <label class="kb-label" for="merma-motivo">Motivo</label>
              <select class="kb-select" id="merma-motivo" name="motivo" required></select>
            </div>
            <div class="kb-field kb-field--wide">
              <label class="kb-label" for="merma-observacion">Observación</label>
              <textarea class="kb-textarea" id="merma-observacion" name="observacion" rows="2"></textarea>
            </div>
            <input type="hidden" id="merma-turno" name="turno" value="${turnoAbierto ? turnoAbierto.id : ""}">
          </form>
        </div>
        <div class="modal__pie">
          <button class="kb-btn kb-btn--ghost" data-cerrar-modal type="button">Cancelar</button>
          <button class="kb-btn kb-btn--danger" id="merma-guardar" type="button">Guardar merma</button>
        </div>
      </div>
    </dialog>

    <dialog class="modal" id="modal-ajustes">
      <div class="modal__dialogo">
        <div class="modal__cabecera">
          <h3 class="kb-title">Ajustes pendientes</h3>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" data-cerrar-modal type="button" aria-label="Cerrar">${icono("equis")}</button>
        </div>
        <div class="modal__cuerpo" id="ajustes-lista"></div>
        <div class="modal__pie">
          <button class="kb-btn kb-btn--ghost" data-cerrar-modal type="button">Cerrar</button>
        </div>
      </div>
    </dialog>

    <dialog class="modal" id="modal-cierre">
      <div class="modal__dialogo">
        <div class="modal__cabecera">
          <h3 class="kb-title">Cierre de turno</h3>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" data-cerrar-modal type="button" aria-label="Cerrar">${icono("equis")}</button>
        </div>
        <div class="modal__cuerpo">
          <p class="kb-sub">Registra el conteo final. La diferencia se calcula contra el sobrante esperado.</p>
          <div id="cierre-campos" class="kb-caja__close-fields"></div>
        </div>
        <div class="modal__pie">
          <button class="kb-btn kb-btn--ghost" data-cerrar-modal type="button">Cancelar</button>
          <button class="kb-btn kb-btn--primary" id="cierre-guardar" type="button">Guardar y cerrar turno</button>
        </div>
      </div>
    </dialog>
  `;
}

function reporteCajaHTML(reporte, categorias, op) {
  return `
    <section class="kb-card kb-card--tarjeta kb-caja__report" id="reporte-caja">
      <div class="kb-caja__header">
        <h2 class="kb-title">Reporte de caja</h2>
        <p class="kb-sub">Inicial · vendido · merma · esperado · contado · diferencia.</p>
        <div class="kb-report__head">
          <img src="${escaparHtml(obtener("config")?.logo || "assets/img/logo.png")}" alt="" width="40" height="40">
          <div>
            <strong>${escaparHtml(obtener("config")?.nombre || "Kokobombo Tarapoto")}</strong>
            <span>Caja · ${capitalizar(formatearFechaDia(op.fecha))} ${formatearFechaSinDia(op.fecha)} · ${reporte.turno ? (reporte.turno.estado === "abierto" ? "Turno abierto" : "Turno cerrado") : "Sin turno"}</span>
          </div>
        </div>
      </div>
      ${reporte.filas.length ? `
      <div class="kb-tablewrap">
        <table class="kb-table kb-table--stack kb-table--compact" id="tabla-reporte-caja">
          <thead>
            <tr>
              <th>Producto</th><th>Categoría</th><th class="num">Inicial</th>
              <th class="num">Vendido</th><th class="num">Merma</th>
              <th class="num">Esperado</th><th class="num">Contado</th><th class="num">Diferencia</th>
            </tr>
          </thead>
          <tbody>
            ${reporte.filas.map((fila) => {
              const cat = categorias.find((c) => c.id === fila.producto.categoriaId);
              const diferencia = fila.diferencia;
              const clase = diferencia == null ? "" : diferencia < 0 ? "kb-caja__dif--falta" : diferencia > 0 ? "kb-caja__dif--sobra" : "kb-caja__dif--cero";
              return `<tr>
                <td data-label="Producto">${escaparHtml(fila.producto.nombre)}</td>
                <td data-label="Categoría">${escaparHtml(cat?.nombre || "—")}</td>
                <td class="num" data-label="Inicial">${fila.inicial}</td>
                <td class="num" data-label="Vendido">${fila.vendido}</td>
                <td class="num" data-label="Merma">${fila.merma}</td>
                <td class="num" data-label="Esperado">${fila.esperado}</td>
                <td class="num" data-label="Contado">${fila.contado == null ? "—" : fila.contado}</td>
                <td class="num ${clase}" data-label="Diferencia" data-signo="${diferencia == null ? "cero" : diferencia < 0 ? "neg" : diferencia > 0 ? "pos" : "cero"}">${diferencia == null ? "—" : `${diferencia > 0 ? "+" : ""}${diferencia}`}</td>
              </tr>`;
            }).join("")}
          </tbody>
          <tfoot>
            <tr>
              <td data-label="Producto">Totales</td>
              <td data-label="Categoría">—</td>
              <td class="num" data-label="Inicial">${reporte.filas.reduce((s, f) => s + Number(f.inicial || 0), 0)}</td>
              <td class="num" data-label="Vendido">${reporte.filas.reduce((s, f) => s + Number(f.vendido || 0), 0)}</td>
              <td class="num" data-label="Merma">${reporte.filas.reduce((s, f) => s + Number(f.merma || 0), 0)}</td>
              <td class="num" data-label="Esperado">${reporte.filas.reduce((s, f) => s + Number(f.esperado || 0), 0)}</td>
              <td class="num" data-label="Contado">—</td>
              <td class="num" data-label="Diferencia" data-signo="cero">${reporte.filas.some((f) => f.diferencia != null) ? `${reporte.filas.reduce((s, f) => s + Number(f.diferencia || 0), 0)}` : "—"}</td>
            </tr>
          </tfoot>
        </table>
      </div>`
      : `<div class="kb-empty">${icono("moneda")}<strong>Sin productos asignados</strong><span>Esta caja todavía no tiene categorías para reportar.</span></div>`}
      <p class="kb-sub">Fecha de operación: ${capitalizar(formatearFechaDia(op.fecha))} ${formatearFechaSinDia(op.fecha)}.</p>
    </section>`;
}


function turnoCerradoHTML(cajaId, usuario) {
  return `
    <section class="kb-card kb-card--tarjeta kb-caja__aviso">
      <div class="kb-caja__header">
        <h2 class="kb-title">Turno cerrado</h2>
        <p class="kb-sub">Abre el turno para comenzar a cobrar.</p>
      </div>
      <div class="kb-caja__actions">
        <button class="kb-btn kb-btn--primary kb-caja__btn" data-accion="abrir-turno" type="button">Abrir turno</button>
      </div>
    </section>`;
}

function subpedidosPendientesHTML(subPendientes, productos, categorias) {
  if (!subPendientes.length) {
    return `<p class="texto-muted">No hay subpedidos pendientes de cobro en esta caja.</p>`;
  }
  return `
    <ul class="kb-caja__list" role="listbox" aria-label="Cobros pendientes">
      ${subPendientes.map((sub) => {
        const catNombres = (sub.categoriaIds || []).map((cId) => {
          const c = categorias.find((cat) => cat.id === cId);
          return c ? c.nombre : cId;
        }).join(", ");
        const pedido = obtener("pedidos").find((p) => p.id === sub.pedidoId);
        const mesa = obtener("mesas").find((m) => m.id === (sub.mesaId || pedido?.mesaId));
        return `
          <li class="kb-caja__row kb-ticket" data-subpedido-id="${sub.id}" role="option" aria-selected="false">
            <span class="kb-ticket__mesa">${escaparHtml(String(mesa?.numero || mesa?.nombre || "—"))}</span>
            <div class="kb-ticket__info">
              <strong class="kb-ticket__title">Mesa ${escaparHtml(String(mesa?.numero || "—"))} · ${sub.pedidoId}</strong>
              <span class="kb-ticket__sub">${escaparHtml(catNombres)}</span>
            </div>
            <span class="kb-ticket__monto kb-ticket__monto">${formatearMoneda(sub.monto)}</span>
          </li>`;
      }).join("")}
    </ul>`;
}

export function montar(contenedor) {
  const usuario = usuarioActual();
  const cajaId = usuario?.cajaId;

  // Cuando otra pestaña crea o cobra un pedido, la cola se actualiza sola.
  const desuscribir = alCambiarDatos(() => recargarRuta());

  function manejarClickPrincipal(evento) {
    const fila = evento.target.closest(".kb-caja__row");
    if (fila) {
      const subpedidoId = fila.dataset.subpedidoId;
      contenedor.querySelectorAll(".kb-caja__row").forEach((f) => {
        f.classList.remove("kb-caja__row--activa");
        f.setAttribute("aria-selected", "false");
      });
      fila.classList.add("kb-caja__row--activa");
      fila.setAttribute("aria-selected", "true");
      mostrarDetalle(contenedor, subpedidoId);
      return;
    }

    if (evento.target.matches("[data-accion='abrir-mermas']")) {
      abrirModalMerma(contenedor);
      return;
    }
    if (evento.target.matches("[data-accion='abrir-ajustes']")) {
      abrirModalAjustes(contenedor);
      return;
    }
    if (evento.target.matches("[data-accion='cerrar-turno']") && !evento.target.disabled) {
      abrirModalCierre(contenedor);
      return;
    }
    if (evento.target.matches("[data-accion='abrir-turno']")) {
      abrirTurno(contenedor, cajaId, usuario);
      return;
    }
    if (evento.target.matches("[data-accion='imprimir-reporte']")) {
      imprimirReporteCaja(contenedor);
      return;
    }
  }

  contenedor.addEventListener("click", manejarClickPrincipal);

  // Campos de cobro dividido: POS y efectivo por separado.
  const inputPos = contenedor.querySelector("#modal-cobro-monto-pos");
  const inputEfectivo = contenedor.querySelector("#modal-cobro-monto-efectivo");
  const inputContado = contenedor.querySelector("#modal-cobro-efectivo-contado");
  const spanCambio = contenedor.querySelector("#modal-cobro-cambio");
  const spanError = contenedor.querySelector("#modal-cobro-error");
  const spanTotal = contenedor.querySelector("#modal-cobro-monto-total");

  function calcularCambio() {
    const efectivo = Number(inputEfectivo?.value || 0);
    const contado = Number(inputContado?.value || 0);
    const cambio = contado - efectivo;
    if (spanCambio) {
      spanCambio.textContent = cambio >= 0
        ? `Cambio: ${formatearMoneda(cambio)}`
        : `Falta: ${formatearMoneda(-cambio)}`;
      spanCambio.classList.toggle("kb-caja__cambio--falta", cambio < 0);
    }
    return { efectivo, contado, cambio };
  }

  function validarCuadre(total) {
    const pos = Number(inputPos?.value || 0);
    const efectivo = Number(inputEfectivo?.value || 0);
    const diferencia = pos + efectivo - total;
    if (spanError) {
      if (Math.abs(diferencia) > 0.004) {
        spanError.textContent = diferencia > 0
          ? `Sobran ${formatearMoneda(diferencia)} respecto al total.`
          : `Faltan ${formatearMoneda(-diferencia)} para completar el total de ${formatearMoneda(total)}.`;
        return false;
      }
      spanError.textContent = "";
    }
    return true;
  }

  for (const input of [inputPos, inputEfectivo, inputContado].filter(Boolean)) {
    input.addEventListener("input", () => {
      calcularCambio();
      if (spanTotal) validarCuadre(Number(spanTotal.dataset.monto || 0));
    });
  }

  // Confirmar cobro.
  const confirmar = contenedor.querySelector("#modal-cobro-confirmar");
  if (confirmar) {
    confirmar.addEventListener("click", () => {
      const subpedidoId = contenedor.querySelector("#modal-cobro-subpedido-id").value;
      if (!subpedidoId) return;
      const total = Number(spanTotal?.dataset.monto || 0);
      const montoPos = Number(inputPos?.value || 0);
      const montoEfectivo = Number(inputEfectivo?.value || 0);
      const efectivoContado = Number(inputContado?.value || 0);
      if (!validarCuadre(total)) return;
      if (montoEfectivo > 0 && efectivoContado < montoEfectivo - 0.004) {
        spanError.textContent = "El efectivo recibido es menor al monto a pagar en efectivo.";
        return;
      }
      spanError.textContent = "";
      confirmarCobro(contenedor, cajaId, subpedidoId, { montoPos, montoEfectivo, efectivoContado });
      const modal = contenedor.querySelector("#modal-cobro");
      if (modal) modal.close();
    });
  }

  // Guardar merma.
  const guardarMerma = contenedor.querySelector("#merma-guardar");
  if (guardarMerma) {
    guardarMerma.addEventListener("click", () => {
      const form = contenedor.querySelector("#form-merma");
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      const campo = (nombre) => form.elements.namedItem(nombre);
      const productoId = campo("producto").value;
      const cantidad = Number(campo("cantidad").value);
      const motivo = campo("motivo").value;
      const observacion = campo("observacion").value;
      const turnoId = campo("turno").value;
      const op = contextoOperacion();

      const merma = crearMerma({
        id: nuevoId("merma"),
        productoId,
        cantidad,
        motivo,
        observacion,
        usuarioId: usuario.id,
        ubicacionTipo: "caja",
        ubicacionId: cajaId,
        fecha: timestampEnFecha(op.fecha),
        turnoId,
        pedidoId: null,
      });

      try {
        transaccion((datos) => {
          const resultado = aplicarMerma(datos.inventario, merma, { barras: datos.barras });
          if (!resultado.ok) throw new Error(resultado.motivo);
          datos.inventario = resultado.inventario;
          datos.mermas.push(merma);
        });
        const modal = contenedor.querySelector("#modal-merma");
        if (modal) modal.close();
        aviso("Merma registrada correctamente", { tipo: "exito" });
      } catch (error) {
        aviso(error.message, { tipo: "error" });
      }
    });
  }

  // Cierre de turno con conteo final.
  const guardarCierre = contenedor.querySelector("#cierre-guardar");
  if (guardarCierre) {
    guardarCierre.addEventListener("click", () => cerrarTurno(contenedor, cajaId));
  }

  return () => {
    desuscribir();
    contenedor.removeEventListener("click", manejarClickPrincipal);
  };
}

function mostrarDetalle(contenedor, subpedidoId) {
  const subpedidos = obtener("subpedidos");
  const productos = obtener("productos");
  const sub = subpedidos.find((s) => s.id === subpedidoId);
  const contenedorDetalle = contenedor.querySelector("#caja-detalle-contenido");
  const vacio = contenedor.querySelector("#caja-detalle-vacio");
  if (!contenedorDetalle || !vacio || !sub) return;

  vacio.classList.add("kb-caja__detail--hidden");
  contenedorDetalle.classList.remove("kb-caja__detail--hidden");

  const itemsHtml = sub.items.map((item) => {
    const producto = productos.find((p) => p.id === item.productoId) || {};
    return `<div class="kb-caja__item">
      <span class="kb-caja__item-name">${item.nombre || producto.nombre || item.productoId}</span>
      <span class="kb-caja__item-qty">${item.cantidad} x ${formatearMoneda(item.precio)}</span>
      <span class="kb-caja__item-total">${formatearMoneda(item.subtotal)}</span>
    </div>`;
  }).join("");

  cobroExistente(subpedidoId);

  contenedorDetalle.innerHTML = `
    <div class="kb-caja__detail-card">
      <p class="kb-sub">${sub.pedidoId} · ${sub.categoriaIds.join(", ")}</p>
      <div class="kb-caja__detail-items">${itemsHtml}</div>
      <div class="kb-caja__detail-total">
        <span class="kb-panel__title">Total a cobrar</span>
        <span class="kb-total kb-total">${formatearMoneda(sub.monto)}</span>
      </div>
      <p class="kb-sub" id="caja-detalle-cobro"></p>
      <button class="kb-btn kb-btn--primary kb-caja__btn" id="caja-btn-cobrar" type="button" ${sub.estado !== "pendiente-cobro" ? "disabled" : ""}>
        Confirmar cobro (${formatearMoneda(sub.monto)})
      </button>
    </div>`;

  contenedor.querySelector("#modal-cobro-subpedido").textContent = `${sub.pedidoId} — ${formatearMoneda(sub.monto)}`;
  contenedor.querySelector("#modal-cobro-subpedido-id").value = sub.id;
  const totalEl = contenedor.querySelector("#modal-cobro-monto-total");
  totalEl.textContent = formatearMoneda(sub.monto);
  totalEl.dataset.monto = sub.monto;
  const iPos = contenedor.querySelector("#modal-cobro-monto-pos");
  const iEfectivo = contenedor.querySelector("#modal-cobro-monto-efectivo");
  const iContado = contenedor.querySelector("#modal-cobro-efectivo-contado");
  if (iPos) iPos.value = 0;
  if (iEfectivo) iEfectivo.value = sub.monto;
  if (iContado) iContado.value = sub.monto;
  const eCambio = contenedor.querySelector("#modal-cobro-cambio");
  const eError = contenedor.querySelector("#modal-cobro-error");
  if (eCambio) {
    eCambio.textContent = `Cambio: ${formatearMoneda(0)}`;
    eCambio.classList.remove("kb-caja__cambio--falta");
  }
  if (eError) eError.textContent = "";

  const btnCobrar = contenedor.querySelector("#caja-btn-cobrar");
  if (btnCobrar && !btnCobrar.disabled) {
    btnCobrar.onclick = () => {
      const modal = contenedor.querySelector("#modal-cobro");
      if (modal) modal.showModal();
    };
  }

  const cobro = cobroExistente(subpedidoId);
  contenedor.querySelector("#caja-detalle-cobro").textContent = cobro
    ? `Ya fue cobrado (${formatearHora(cobro.hora)})`
    : "Pendiente de cobro.";
}

function cobroExistente(subpedidoId) {
  const cobros = obtener("cobros");
  return cobros.find((c) => c.subpedidoId === subpedidoId);
}

function confirmarCobro(contenedor, cajaId, subpedidoId, { montoPos = 0, montoEfectivo = 0, efectivoContado = 0 } = {}) {
  const usuario = usuarioActual();
  if (!usuario) return;
  const op = contextoOperacion();

  const mPos = Number(montoPos) || 0;
  const mEfectivo = Number(montoEfectivo) || 0;
  const mContado = Number(efectivoContado) || 0;

  // Validación dentro de la transacción para evitar race condition
  try {
    transaccion((datos) => {
      const idx = datos.subpedidos.findIndex((s) => s.id === subpedidoId);
      if (idx === -1) throw new Error("Subpedido no encontrado");
      const sub = datos.subpedidos[idx];

      // Prevenir doble cobro: validar estado y que no tenga cobroId
      if (sub.estado === "cobrado" || sub.cobroId) {
        throw new Error("Este subpedido ya fue cobrado");
      }
      if (sub.estado !== "pendiente-cobro") {
        throw new Error("Solo se pueden cobrar subpedidos en estado 'pendiente-cobro'");
      }

      // El cobro debe cuadrar exactamente con el monto del subpedido.
      if (Math.abs((mPos + mEfectivo) - Number(sub.monto)) > 0.004) {
        throw new Error("Los montos de POS y efectivo no completan el total del subpedido.");
      }

      const cobroId = nuevoId("cob");
      // POS si solo hay monto POS, efectivo si solo hay monto efectivo, mixto si hay ambos.
      const metodo = mPos > 0 && mEfectivo > 0 ? "mixto" : mPos > 0 ? "POS" : "efectivo";
      const cobro = {
        id: cobroId,
        subpedidoId: sub.id,
        cajaId,
        metodo,
        monto: sub.monto,
        montoPos: mPos,
        montoEfectivo: mEfectivo,
        efectivoContado: mContado,
        efectivoCambio: mContado - mEfectivo,
        cajeroId: usuario.id,
        hora: timestampEnFecha(op.fecha),
      };

      // El subpedido nace "cobrado" y pasa de inmediato a la cola de barra
      // como "pendiente" (planificación §4.1 y §4.2).
      sub.estado = avanzarEstado("cobrado");
      sub.cobroId = cobroId;
      sub.actualizadoEn = timestampEnFecha(op.fecha);
      datos.cobros.push(cobro);
    });
    aviso("Cobro confirmado. El pedido ya está en barra.", { tipo: "exito" });
  } catch (error) {
    aviso(error.message, { tipo: "error" });
  }
}

function abrirModalMerma(contenedor) {
  const modal = contenedor.querySelector("#modal-merma");
  if (!modal) return;
  const productos = obtener("productos");
  const selProducto = modal.querySelector("#merma-producto");
  const selMotivo = modal.querySelector("#merma-motivo");
  selProducto.innerHTML = productos.map((p) => `<option value="${p.id}">${escaparHtml(p.nombre)}</option>`).join("");
  selMotivo.innerHTML = MOTIVOS_MERMA.map((m) => `<option value="${m}">${escaparHtml(m)}</option>`).join("");
  modal.showModal();
}

function abrirModalAjustes(contenedor) {
  const modal = contenedor.querySelector("#modal-ajustes");
  const lista = contenedor.querySelector("#ajustes-lista");
  if (!modal || !lista) return;
  const ajustes = obtener("ajustes");
  const pendientes = ajustes.filter((a) => !a.resueltoPor);
  if (!pendientes.length) {
    lista.innerHTML = `<p class="texto-muted">No hay ajustes pendientes.</p>`;
    modal.showModal();
    return;
  }
  lista.innerHTML = pendientes.map((a) => `
    <div class="kb-ajuste">
      <span class="kb-ajuste__pedido">${a.pedidoId}</span>
      <span class="kb-ajuste__monto">${formatearMoneda(a.diferencia)} (${a.sentido})</span>
      <span class="kb-ajuste__estado">Pendiente</span>
    </div>`).join("");
  modal.showModal();
}

function abrirTurno(contenedor, cajaId, usuario) {
  const inventario = obtener("inventario");
  const op = contextoOperacion();
  const turnoId = `turno-${op.fecha}-${cajaId}`;
  const conteoInicial = {};
  inventario.forEach((r) => {
    if (r.ubicacion === cajaId) conteoInicial[r.productoId] = Number(r.cantidad);
  });

  const existente = obtener("turnos").find((t) => t.id === turnoId);
  if (existente) {
    aviso("Ya existe un turno para esta fecha y caja.", { tipo: "info" });
    return;
  }

  transaccion((datos) => {
    datos.turnos.push({
      id: turnoId,
      cajaId,
      fecha: op.fecha,
      estado: "abierto",
      abiertoPor: usuario.id,
      abiertoEn: timestampEnFecha(op.fecha),
      cerradoPor: null,
      cerradoEn: null,
      conteoInicial,
      conteoFinal: {},
    });
  });
  aviso("Turno abierto con el conteo inicial.", { tipo: "exito" });
}

function abrirModalCierre(contenedor) {
  const modal = contenedor.querySelector("#modal-cierre");
  const campos = contenedor.querySelector("#cierre-campos");
  if (!modal || !campos) return;

  const op = contextoOperacion();
  const usuario = usuarioActual();
  const cajaId = usuario?.cajaId;
  const categorias = obtener("categorias");
  const productos = obtener("productos");
  const inventario = obtener("inventario");
  const turnos = obtener("turnos");
  const turno = turnos.find((t) => t.cajaId === cajaId && t.estado === "abierto");
  const reporte = reporteCaja({
    cajaId,
    fecha: op.fecha,
    productos,
    categorias,
    inventario,
    movimientos: obtener("movimientosAlmacen"),
    subpedidos: obtener("subpedidos"),
    cobros: obtener("cobros"),
    mermas: obtener("mermas"),
    turnos,
    barras: obtener("barras"),
  });

  campos.innerHTML = `
    <div class="kb-tablewrap"><table class="kb-table kb-table--stack kb-table--compact" id="tabla-cierre-caja">
      <thead>
        <tr><th>Producto</th><th class="num">Esperado</th><th class="num">Contado</th></tr>
      </thead>
      <tbody>
        ${reporte.filas.map((fila) => `
          <tr>
            <td data-label="Producto">${escaparHtml(fila.producto.nombre)}</td>
            <td class="num" data-label="Esperado">${fila.esperado}</td>
            <td class="num" data-label="Contado">
              <input class="kb-input kb-caja__count" type="number" min="0"
                     data-producto-id="${fila.producto.id}"
                     value="${fila.contado == null ? fila.esperado : fila.contado}"
                     aria-label="Contado de ${escaparHtml(fila.producto.nombre)}">
            </td>
          </tr>`).join("")}
      </tbody>
    </table></div>`;
  modal.showModal();
}

function cerrarTurno(contenedor, cajaId) {
  const usuario = usuarioActual();
  const op = contextoOperacion();
  const turnos = obtener("turnos");
  const turno = turnos.find((t) => t.cajaId === cajaId && t.estado === "abierto");
  if (!turno) {
    aviso("No hay un turno abierto.", { tipo: "info" });
    return;
  }

  const conteoFinal = {};
  contenedor.querySelectorAll(".kb-caja__count").forEach((input) => {
    conteoFinal[input.dataset.productoId] = Number(input.value || 0);
  });

  try {
    transaccion((datos) => {
      const actual = datos.turnos.find((t) => t.id === turno.id);
      if (!actual || actual.estado !== "abierto") {
        throw new Error("El turno ya fue cerrado.");
      }
      actual.estado = "cerrado";
      actual.conteoFinal = conteoFinal;
      actual.cerradoPor = usuario.id;
      actual.cerradoEn = timestampEnFecha(op.fecha);
    });
    const modal = contenedor.querySelector("#modal-cierre");
    if (modal) modal.close();
    aviso("Turno cerrado con el conteo final.", { tipo: "exito" });
  } catch (error) {
    aviso(error.message, { tipo: "error" });
  }
}

function imprimirReporteCaja(contenedor) {
  const op = contextoOperacion();
  const usuario = usuarioActual();
  const cajaId = usuario?.cajaId;
  const cajas = obtener("cajas");
  const caja = cajas.find((c) => c.id === cajaId) || {};
  const categorias = obtener("categorias");
  const reporte = reporteCaja({
    cajaId,
    fecha: op.fecha,
    productos: obtener("productos"),
    categorias,
    inventario: obtener("inventario"),
    movimientos: obtener("movimientosAlmacen"),
    subpedidos: obtener("subpedidos"),
    cobros: obtener("cobros"),
    mermas: obtener("mermas"),
    turnos: obtener("turnos"),
    barras: obtener("barras"),
  });

  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    aviso("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para imprimir.", { tipo: "error" });
    return;
  }
  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Reporte de Caja - ${escaparHtml(caja.nombre || cajaId || "")}</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 20px; background: white; color: black; }
        h1, h2 { margin: 0 0 10px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px; }
        th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
        th { background: #f5f5f5; }
        .num { text-align: right; font-variant-numeric: tabular-nums; }
        .kb-table tfoot td { font-weight: bold; background: #f0f0f0; }
        .kb-table td[data-signo="neg"] { color: #b91c1c; }
        .kb-table td[data-signo="pos"] { color: #0369a1; }
        .kb-report__head { border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
        .kb-print-footer { margin-top: 30px; font-size: 11px; color: #666; }
      </style>
    </head>
    <body onload="window.print()">
      <div class="kb-report__head">
        <h1>${escaparHtml(caja.nombre || cajaId || "")}</h1>
        <p>${capitalizar(formatearFechaDia(op.fecha))} ${formatearFechaSinDia(op.fecha)}</p>
        <p>Turno: ${reporte.turno ? (reporte.turno.estado === "abierto" ? "Abierto" : "Cerrado") : "Sin turno"} | Usuario: ${escaparHtml(usuario.nombre)}</p>
      </div>

      <h2>Montos por método de pago y categoría</h2>
      <table class="kb-table">
        <thead><tr><th>Concepto</th><th class="num">Monto</th></tr></thead>
        <tbody>
          <tr><td>POS</td><td class="num">${formatearMoneda(reporte.porMetodo.POS || 0)}</td></tr>
          <tr><td>Efectivo</td><td class="num">${formatearMoneda(reporte.porMetodo.efectivo || 0)}</td></tr>
          ${Object.entries(reporte.porCategoria).map(([catId, monto]) => {
            const cat = categorias.find((c) => c.id === catId);
            return `<tr><td>${escaparHtml(cat ? cat.nombre : catId)}</td><td class="num">${formatearMoneda(monto)}</td></tr>`;
          }).join("")}
          <tr><td>Total cobrado</td><td class="num">${formatearMoneda(reporte.totalVendido)}</td></tr>
        </tbody>
      </table>

      <h2>Reporte por producto</h2>
      <table class="kb-table">
        <thead>
          <tr><th>Producto</th><th class="num">Inicial</th><th class="num">Vendido</th><th class="num">Merma</th><th class="num">Esperado</th><th class="num">Contado</th><th class="num">Diferencia</th></tr>
        </thead>
        <tbody>
          ${reporte.filas.map((fila) => {
            const diferencia = fila.diferencia;
            const signo = diferencia == null ? "cero" : diferencia < 0 ? "neg" : diferencia > 0 ? "pos" : "cero";
            return `<tr>
              <td>${escaparHtml(fila.producto.nombre)}</td>
              <td class="num">${fila.inicial}</td>
              <td class="num">${fila.vendido}</td>
              <td class="num">${fila.merma}</td>
              <td class="num">${fila.esperado}</td>
              <td class="num">${fila.contado == null ? "—" : fila.contado}</td>
              <td class="num" data-signo="${signo}">${diferencia == null ? "—" : `${diferencia > 0 ? "+" : ""}${diferencia}`}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>

      <div class="kb-print-footer">
        <p>Generado por Kokobombo Tarapoto · ${new Date().toLocaleString("es-PE")}</p>
      </div>
    </body>
    </html>
  `);
  printWindow.document.close();
}

