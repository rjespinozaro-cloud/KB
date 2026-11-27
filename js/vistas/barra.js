/**
 * Vista de Barra — Bartender y Atención en barra (Fase 5).
 *
 * Una sola pantalla con la cola de tarjetas grandes de la barra, ordenada por
 * antigüedad. Un tap en la tarjeta avanza el estado:
 *   Pendiente → En proceso → Por entregar → Entregado (desaparece).
 * Cada tarjeta tiene un botón "Merma" para registrar una merma de preparación
 * (queda pendiente de confirmar por caja o administrador).
 * Incluye cronómetro por pedido y resalte si excede el tiempo límite.
 * Todas las reglas viven en /js/reglas; esta vista solo pinta y llama a
 * datos.js. Se sincroniza entre sesiones mediante alCambiarDatos.
 */

import { cabeceraApp, aviso, escaparHtml } from "../core/componentes.js";
import { obtener, transaccion, nuevoId, alCambiarDatos } from "../core/datos.js";
import { usuarioActual } from "../core/sesion.js";
import { contextoOperacion } from "../core/operacion.js";
import { formatearMoneda, formatearHora, capitalizar, formatearFechaDia, formatearFechaSinDia } from "../core/formatos.js";
import { siguienteEstado, estaEnProcesoOPosterior } from "../reglas/estados.js";
import { timestampEnFecha } from "../reglas/fechas.js";
import { icono } from "../core/iconos.js";
import { aplicarMerma, crearMerma, stockDe } from "../reglas/inventario.js";
import { limitesDe } from "../reglas/alertas.js";

const ESTADOS_COLA = ["pendiente", "en-proceso", "por-entregar"];

let intervalo = null;

export function render() {
  const op = contextoOperacion();
  const usuario = usuarioActual();
  const barra = obtener("barras").find((b) => b.id === usuario?.barraId);
  return `
    ${cabeceraApp(`Barra · ${barra?.nombre || "Atención"}`, usuario, { notificaciones: true })}
    <div class="app kb-app">
      <main class="contenido barra" id="contenido">
        <div class="kb-barra"></div>
      </main>
    </div>

    <dialog class="modal" id="modal-merma-barra">
      <div class="modal__dialogo">
        <div class="modal__cabecera">
          <h3 class="kb-title">Registrar merma de preparación</h3>
          <button class="kb-btn--icon kb-btn--ghost" data-cerrar-modal type="button" aria-label="Cerrar">${icono("equis")}</button>
        </div>
        <div class="modal__cuerpo">
          <div class="kb-form">
            <div class="kb-field">
              <label class="kb-label" for="merma-material">Producto</label>
              <select class="kb-select" id="merma-material" required></select>
            </div>
            <div class="kb-field">
              <label class="kb-label" for="merma-cantidad">Cantidad</label>
              <input class="kb-input" id="merma-cantidad" type="number" min="1" value="1" required>
            </div>
            <p class="kb-hint kb-field--wide">La merma queda pendiente hasta que caja o administración la confirme.</p>
          </div>
        </div>
        <div class="modal__acciones">
          <button class="kb-btn kb-btn--primary" data-registrar-merma type="button">Registrar</button>
          <button class="kb-btn kb-btn--ghost" data-cerrar-modal type="button">Cancelar</button>
        </div>
      </div>
    </dialog>

    <dialog class="modal" id="modal-relleno-barra">
      <div class="modal__dialogo">
        <div class="modal__cabecera">
          <h3 class="kb-title">Pedir relleno al almacén</h3>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" data-cerrar-modal type="button" aria-label="Cerrar">${icono("equis")}</button>
        </div>
        <div class="modal__cuerpo">
          <p class="kb-sub">La solicitud queda pendiente hasta que almacén la apruebe. El stock ingresará a la caja vinculada a esta barra.</p>
          <div id="relleno-barra-pendientes"></div>
          <form id="form-relleno-barra" class="kb-form">
            <div class="kb-field">
              <label class="kb-label" for="relleno-barra-producto">Producto</label>
              <select class="kb-select" id="relleno-barra-producto" required></select>
            </div>
            <div class="kb-field">
              <label class="kb-label" for="relleno-barra-cantidad">Cantidad</label>
              <input type="number" class="kb-input" id="relleno-barra-cantidad" min="1" value="1" required>
            </div>
            <div class="kb-field kb-field--wide">
              <label class="kb-label" for="relleno-barra-observacion">Observación</label>
              <input type="text" class="kb-input" id="relleno-barra-observacion" placeholder="Ej. Stock bajo en barra">
            </div>
          </form>
          <p id="relleno-barra-error" class="kb-sub" style="color: var(--danger); min-height: 1.2em;"></p>
        </div>
        <div class="modal__pie">
          <button class="kb-btn kb-btn--ghost" data-cerrar-modal type="button">Cancelar</button>
          <button class="kb-btn kb-btn--primary" id="relleno-barra-enviar" type="button">Enviar pedido</button>
        </div>
      </div>
    </dialog>
  `;
}

export function montar(contenedor) {
  const op = contextoOperacion();
  const usuario = usuarioActual();
  const raiz = contenedor.querySelector(".kb-barra");
  if (!raiz) return;
  raiz.innerHTML = `
    <header class="kb-barra__viewheader">
      <div class="kb-barra__viewheader-row">
        <div>
          <h2 class="kb-title">Cola de barra</h2>
          <p class="kb-sub">Un toque en la tarjeta avanza el estado de la preparación.</p>
        </div>
        <button class="kb-btn kb-btn--ghost" data-accion="abrir-relleno-barra" type="button">${icono("camion")} Pedir relleno al almacén</button>
      </div>
    </header>
    <div class="kb-barra__list"></div>
  `;

  raiz.querySelector("[data-accion='abrir-relleno-barra']")?.addEventListener("click", () => {
    abrirModalRellenoBarra();
  });
  document.querySelector("#relleno-barra-enviar")?.addEventListener("click", () => {
    confirmarRellenoBarra(usuario);
  });
  document.querySelector("#relleno-barra-producto")?.addEventListener("change", () => {
    const selector = document.querySelector("#relleno-barra-producto");
    const input = document.querySelector("#relleno-barra-cantidad");
    const sugerir = selector?.selectedOptions?.[0]?.dataset.sugerir;
    if (input && sugerir) input.value = sugerir;
  });

  const desuscribir = alCambiarDatos(() => {
    pintar();
  });

  // Cronómetro: actualiza los textos de tiempo transcurrido cada segundo.
  function tick() {
    contenedor.querySelectorAll(".kb-barra__timer").forEach((el) => {
      const inicio = el.dataset.inicio;
      if (!inicio) return;
      const minutos = transcurridoMinutos(inicio);
      el.textContent = formatoTiempo(minutos);
      // Resaltar si excede tiempo límite
      const config = obtener("config");
      const limite = config?.tiempoLimiteBarraMin || 12;
      const tarjeta = el.closest(".kb-barra__card");
      if (tarjeta && minutos >= limite) {
        tarjeta.classList.add("kb-barra__card--alerta");
      }
    });
  }
  pintar();
  intervalo = setInterval(tick, 1000);

  return () => {
    desuscribir();
    if (intervalo) clearInterval(intervalo);
  };
}

function pintar() {
  const raiz = document.querySelector(".kb-barra__list");
  if (!raiz) return;
  const op = contextoOperacion();
  const usuario = usuarioActual();
  const barraId = usuario?.barraId;
  const subpedidos = obtener("subpedidos");
  const productos = obtener("productos");
  const categorias = obtener("categorias");
  const cajas = obtener("cajas");

  if (!barraId) {
    raiz.innerHTML = `<p class="texto-centro texto-muted">Usuario sin barra asignada.</p>`;
    return;
  }

  // Subpedidos de esta barra que están en cola (cobrados en adelante).
  // "entregado" ya no se muestra: el último tap lo retira de la cola.
  const subEnBarra = subpedidos.filter((s) => {
    if (s.barraId !== barraId) return false;
    return ESTADOS_COLA.includes(s.estado);
  });

  // Ordenar por antigüedad (creadoEn)
  subEnBarra.sort((a, b) => (a.creadoEn || "").localeCompare(b.creadoEn || ""));

  if (!subEnBarra.length) {
    raiz.innerHTML = `
      <div class="texto-centro pila" style="padding: var(--e-8);">
        <span class="icono" style="width:48px;height:48px;color:var(--text-muted);margin:0 auto;">${icono("llama")}</span>
        <p class="texto-muted">No hay pedidos en cola.</p>
      </div>`;
    return;
  }

  const config = obtener("config");
  const limiteMin = config?.tiempoLimiteBarraMin || 12;

  raiz.innerHTML = subEnBarra.map((sub, i) => tarjetaBarraHTML(sub, productos, categorias, limiteMin, i)).join("");

  // Event listeners para avanzar estado y merma
  raiz.querySelectorAll(".kb-barra__card").forEach((tarjeta) => {
    tarjeta.addEventListener("click", (e) => {
      if (e.target.closest(".kb-barra__wastebtn")) return;
      const subpedidoId = tarjeta.dataset.subpedidoId;
      avanzarEstadoBarra(subpedidoId);
    });
  });

  raiz.querySelectorAll(".kb-barra__wastebtn").forEach((boton) => {
    boton.addEventListener("click", (e) => {
      e.stopPropagation();
      const subpedidoId = boton.closest(".kb-barra__card").dataset.subpedidoId;
      abrirModalMerma(subpedidoId);
    });
  });
}

function tarjetaBarraHTML(sub, productos, categorias, limiteMin, indice = 0) {
  const minutos = transcurridoMinutos(sub.creadoEn);
  const excede = minutos >= limiteMin;
  const estadoClase = `kb-barra__card--${sub.estado}`;
  const pedido = obtener("pedidos").find((p) => p.id === sub.pedidoId);

  const itemsHtml = (sub.items || []).map((item) => {
    const prod = productos.find((p) => p.id === item.productoId) || {};
    const cat = categorias.find((c) => c.id === item.categoriaId) || {};
    return `
      <div class="kb-barra__item">
        <span class="kb-barra__item-name">${item.nombre || prod.nombre || item.productoId}</span>
        <span class="kb-barra__item-qty">${item.cantidad} x ${formatearMoneda(item.precio)}</span>
        <span class="kb-barra__item-total">${formatearMoneda(item.subtotal)}</span>
      </div>`;
  }).join("");

  const mesaId = sub.mesaId || pedido?.mesaId;
  const sectorId = sub.sectorId || pedido?.sectorId;
  const mesa = mesaId ? obtener("mesas").find((m) => m.id === mesaId) : null;
  const sector = sectorId ? obtener("sectores").find((s) => s.id === sectorId) : null;

  return `
    <article class="kb-barra__card kb-card kb-reveal ${estadoClase} ${excede ? "kb-barra__card--alerta" : ""}" data-subpedido-id="${sub.id}" style="--i:${indice}">
      <header class="kb-barra__header">
        <div class="fila">
          <span class="kb-barra__table">${icono("capas")} Mesa ${escaparHtml(String(mesa?.numero || mesa?.nombre || mesaId || "—"))}</span>
          <span class="kb-barra__sector">${escaparHtml(sector?.nombre || sectorId || "")}</span>
        </div>
        <div class="fila">
          <span class="kb-barra__state etiqueta etiqueta--${sub.estado}">${capitalizar(sub.estado)}</span>
          ${excede ? `<span class="kb-barra__alert">${icono("alerta")} ${minutos}m (límite ${limiteMin}m)</span>` : ""}
        </div>
      </header>
      <div class="kb-barra__items">${itemsHtml}</div>
      <footer class="kb-barra__footer">
        <span class="kb-barra__time">Creado: ${formatearHora(sub.creadoEn)}</span>
        <span class="kb-barra__timer" data-inicio="${sub.creadoEn}">${formatoTiempo(minutos)}</span>
        <span class="kb-barra__amount">${formatearMoneda(sub.monto)}</span>
        <button class="kb-barra__wastebtn" type="button" aria-label="Registrar merma">${icono("merma")}</button>
      </footer>
    </article>`;
}

function transcurridoMinutos(texto) {
  const inicio = new Date(texto);
  // En modo demostración el "ahora" es la fecha de operación con la hora
  // actual, para que los cronómetros no acumulen días reales transcurridos.
  const ahora = new Date(timestampEnFecha(contextoOperacion().fecha));
  const diff = ahora - inicio;
  return Math.max(0, Math.round(diff / 60000));
}

function formatoTiempo(minutos) {
  if (minutos < 1) return "0m";
  if (minutos < 60) return `${minutos}m`;
  const horas = Math.floor(minutos / 60);
  const mins = minutos % 60;
  return horas ? `${horas}h ${mins}m` : `${mins}m`;
}

function avanzarEstadoBarra(subpedidoId) {
  const op = contextoOperacion();
  try {
    transaccion((datos) => {
      const idx = datos.subpedidos.findIndex((s) => s.id === subpedidoId);
      if (idx === -1) return;
      const sub = datos.subpedidos[idx];
      const estadoActual = sub.estado;
      if (!ESTADOS_COLA.includes(estadoActual)) return;
      const siguiente = siguienteEstado(estadoActual);
      if (!siguiente) return;
      sub.estado = siguiente;
      sub.actualizadoEn = timestampEnFecha(op.fecha);
      // Si llega a "entregado", limpiar campos de barra
      if (siguiente === "entregado") {
        sub.entregadoEn = sub.actualizadoEn;
      }
    });
    const evento = new CustomEvent("caja:actualizar");
    document.dispatchEvent(evento);
    const subActualizado = obtener("subpedidos").find(s => s.id === subpedidoId);
    const estadoTexto = subActualizado ? capitalizar(subActualizado.estado) : "";
    aviso(`Estado avanzado a ${estadoTexto}`, { tipo: "exito" });
  } catch (error) {
    aviso(error.message, { tipo: "error" });
  }
}

/** Productos que puede pedir una barra: los de sus categorías (incluidas las
 * que apuntan a la barra por `barraId`) y los insumos de cóctel de su caja. */
function productosDeBarra(barra) {
  const caja = obtener("cajas").find((c) => c.id === barra?.cajaId) || {};
  const categorias = new Set(
    (barra?.categoriaIds?.length ? barra.categoriaIds : caja.categoriaIds) || [],
  );
  for (const categoria of obtener("categorias")) {
    if (categoria.barraId === barra?.id && categoria.cajaId === barra?.cajaId) {
      categorias.add(categoria.id);
    }
  }
  return obtener("productos").filter(
    (producto) => producto.activo !== false && categorias.has(producto.categoriaId),
  );
}

function abrirModalRellenoBarra() {
  const modal = document.querySelector("#modal-relleno-barra");
  const selector = document.querySelector("#relleno-barra-producto");
  const pendientes = document.querySelector("#relleno-barra-pendientes");
  if (!modal || !selector) return;

  const usuario = usuarioActual();
  const barra = obtener("barras").find((b) => b.id === usuario?.barraId);
  const cajaId = barra?.cajaId;
  if (!barra || !cajaId) {
    aviso("Esta barra no tiene una caja vinculada para recibir stock.", { tipo: "error" });
    return;
  }

  const productos = productosDeBarra(barra);
  if (!productos.length) {
    aviso("Esta barra no tiene productos configurados para pedir relleno.", { tipo: "info" });
    return;
  }

  const inventario = obtener("inventario");
  selector.innerHTML = productos.map((producto) => {
    const { min, max } = limitesDe(producto, "caja");
    const stock = stockDe(inventario, producto.id, cajaId);
    const sugerir = Math.max(1, (max || min * 2 || 1) - stock);
    return `<option value="${producto.id}" data-stock="${stock}" data-min="${min}" data-max="${max}" data-sugerir="${sugerir}">
      ${escaparHtml(producto.nombre)} · stock ${stock} / mín ${min}
    </option>`;
  }).join("");
  const input = document.querySelector("#relleno-barra-cantidad");
  const sugerir = selector.selectedOptions?.[0]?.dataset.sugerir;
  if (input && sugerir) input.value = sugerir;

  const solicitudes = obtener("solicitudesAlmacen").filter(
    (s) => s.destino === cajaId && s.tipo === "relleno" && s.estado === "pendiente",
  );
  if (pendientes) {
    pendientes.innerHTML = solicitudes.length
      ? `<p class="kb-panel__title">Pedidos pendientes de esta caja</p>
         <div class="kb-tags">${solicitudes.map((s) => {
           const producto = obtener("productos").find((p) => p.id === s.productoId);
           return `<span class="kb-tag" data-tono="orange">${escaparHtml(producto?.nombre || s.productoId)} · ${s.cantidad} u.</span>`;
         }).join("")}</div>`
      : "";
  }

  document.querySelector("#relleno-barra-observacion").value = "";
  document.querySelector("#relleno-barra-error").textContent = "";
  modal.showModal();
}

function confirmarRellenoBarra(usuario) {
  const modal = document.querySelector("#modal-relleno-barra");
  const selector = document.querySelector("#relleno-barra-producto");
  const error = document.querySelector("#relleno-barra-error");
  if (!modal || !selector || !error) return;

  const productoId = selector.value;
  const cantidad = Number(document.querySelector("#relleno-barra-cantidad").value);
  const observacion = document.querySelector("#relleno-barra-observacion").value.trim();
  const barra = obtener("barras").find((b) => b.id === usuario?.barraId);
  const cajaId = barra?.cajaId;

  if (!barra || !cajaId) {
    error.textContent = "Esta barra no tiene una caja vinculada para recibir stock.";
    return;
  }
  if (!productoId || !Number.isInteger(cantidad) || cantidad <= 0) {
    error.textContent = "Selecciona un producto y una cantidad entera mayor que cero.";
    return;
  }

  try {
    transaccion((datos) => {
      datos.solicitudesAlmacen.push({
        id: nuevoId("sol"),
        productoId,
        cantidad,
        destino: cajaId,
        destinoEtiqueta: `Barra · ${barra.nombre || barra.id}`,
        tipo: "relleno",
        solicitadoPor: usuario.id,
        fecha: new Date().toISOString(),
        estado: "pendiente",
        aprobadoPor: null,
        fechaAprobacion: null,
        observacion: observacion || "Relleno solicitado desde barra",
      });
    });
    modal.close();
    aviso("Pedido de relleno enviado al almacén.", { tipo: "exito" });
  } catch (errorTransaccion) {
    error.textContent = errorTransaccion.message;
    aviso(errorTransaccion.message, { tipo: "error" });
  }
}

function abrirModalMerma(subpedidoId) {
  const modal = document.querySelector("#modal-merma-barra");
  if (!modal) return;
  const sub = obtener("subpedidos").find((s) => s.id === subpedidoId);
  if (!sub) return;

  // Poblar material con los items del subpedido
  const itemsHtml = (sub.items || []).map((item) => `
    <option value="${item.productoId}">${item.nombre || item.productoId} (x${item.cantidad})</option>
  `).join("");
  const select = modal.querySelector("#merma-material");
  select.innerHTML = itemsHtml;
  modal.querySelector("#merma-cantidad").value = "1";

  modal.dataset.subpedidoId = subpedidoId;
  modal.showModal();

  // Handler para guardar
  const guardarBtn = modal.querySelector("[data-registrar-merma]");
  guardarBtn.onclick = async () => {
    const cantidad = Number(modal.querySelector("#merma-cantidad").value);
    const productoId = modal.querySelector("#merma-material").value;
    if (!cantidad || !productoId) return;
    const op = contextoOperacion();

    const merma = crearMerma({
      id: nuevoId("merma"),
      productoId,
      cantidad,
      motivo: "Error de preparación",
      observacion: `Merma de preparación en subpedido ${subpedidoId}`,
      usuarioId: usuarioActual().id,
      ubicacionTipo: "barra",
      // La ubicación de una merma de barra es la barra; el stock se descuenta
      // de la caja vinculada (js/reglas/inventario.js).
      ubicacionId: sub.barraId,
      fecha: timestampEnFecha(op.fecha),
      turnoId: null,
      pedidoId: sub.pedidoId,
    });

    try {
      await transaccion((datos) => {
        const resultado = aplicarMerma(datos.inventario, merma, { barras: datos.barras });
        if (!resultado.ok) throw new Error(resultado.motivo);
        datos.inventario = resultado.inventario;
        datos.mermas.push(merma);
      });
      modal.close();
      aviso("Merma registrada (pendiente de confirmar)", { tipo: "exito" });
    } catch (error) {
      aviso(error.message, { tipo: "error" });
    }
  };
}
