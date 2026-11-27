/**
 * Componentes interactivos reutilizables.
 * El marcado visual vive en CSS; aquí solo el comportamiento y los
 * fragmentos HTML que se repiten en varias vistas.
 */

import { icono } from "./iconos.js";
import { NOMBRE_ROL } from "./permisos.js";
import { contextoOperacion } from "./operacion.js";
import { obtener } from "./datos.js";
import { capitalizar, formatearFecha } from "./formatos.js";
import { notificacionesPara } from "../reglas/alertas.js";

/* ---------------- Etiquetas de estado ---------------- */

const ESTADOS = {
  creado: { texto: "Creado", icono: "borrador" },
  "pendiente-cobro": { texto: "Pendiente de cobro", icono: "moneda" },
  cobrado: { texto: "Cobrado", icono: "check" },
  pendiente: { texto: "Pendiente", icono: "reloj" },
  "en-proceso": { texto: "En proceso", icono: "llama" },
  "por-entregar": { texto: "Por entregar", icono: "campana" },
  entregado: { texto: "Entregado", icono: "doble-check" },
  cancelado: { texto: "Cancelado", icono: "equis" },
};

/**
 * Etiqueta de estado: siempre color + icono + texto (diseno.md §10).
 * @param {keyof typeof ESTADOS} estado
 */
export function etiquetaEstado(estado) {
  const datos = ESTADOS[estado] || ESTADOS.creado;
  return `<span class="etiqueta etiqueta--${estado}">${icono(datos.icono)}${datos.texto}</span>`;
}

/**
 * Devuelve solo el texto legible del estado (sin HTML ni icono).
 * Útil para vistas que ya aplican estilo visual por clase CSS.
 * @param {keyof typeof ESTADOS} estado
 */
export function textoEstado(estado) {
  const datos = ESTADOS[estado] || ESTADOS.creado;
  return datos.texto;
}

/* ---------------- Utilidades de marcado ---------------- */

export function escaparHtml(valor) {
  return String(valor)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function iniciales(nombre) {
  return String(nombre)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() || "")
    .join("");
}

/* ---------------- Fragmentos de estructura ---------------- */

export function botonTema() {
  return `
    <button class="interruptor-tema kb-iconbtn" type="button" data-accion="alternar-tema"
            aria-pressed="false" aria-label="Cambiar a modo oscuro" title="Modo oscuro">
      ${icono("luna", "icono-luna")}
      ${icono("sol", "icono-sol")}
    </button>`;
}

export function franjaDemostracion() {
  const operacion = contextoOperacion();
  if (!operacion.simulada) return "";

  return `
    <div class="kb-demo" role="status">
      <span class="kb-chip">${icono("info")} Modo demostración</span>
      <span>Fecha de operación: <b>${capitalizar(formatearFecha(operacion.fecha))}</b> · hoy es ${operacion.diaReal}.</span>
    </div>`;
}

/* ---------------- Notificaciones (campana de stock) ---------------- */

/**
 * Campana de notificaciones de la cabecera.
 * Muestra las alertas de stock de cajas/barras y las solicitudes pendientes
 * que corresponden al rol de la sesión.
 * @param {Array<{clave: string, nivel: string, icono: string, titulo: string,
 *   detalle: string}>} notificaciones
 */
export function campanaNotificaciones(notificaciones = []) {
  const total = notificaciones.length;
  const criticas = notificaciones.filter((n) => n.nivel === "critico").length;

  const lista = total
    ? `<ul class="kb-notif__lista" role="list">
        ${notificaciones.map((n) => `
          <li class="kb-notif__item" data-nivel="${escaparHtml(n.nivel)}">
            <span class="kb-notif__icono">${icono(n.icono || "campana")}</span>
            <span class="kb-notif__texto">
              <strong>${escaparHtml(n.titulo)}</strong>
              <small>${escaparHtml(n.detalle)}</small>
            </span>
          </li>`).join("")}
      </ul>`
    : `<p class="kb-notif__vacio">${icono("check")} Sin alertas de stock.</p>`;

  return `
    <div class="kb-notif" data-notif>
      <button class="kb-iconbtn kb-notif__btn" type="button"
              data-accion="alternar-notificaciones"
              aria-expanded="false" aria-controls="panel-notificaciones"
              title="Notificaciones"
              aria-label="Notificaciones${total ? `, ${total} pendientes` : ""}">
        ${icono("campana")}
        ${total ? `<span class="kb-notif__badge" data-nivel="${criticas ? "critico" : "aviso"}">${total > 99 ? "99+" : total}</span>` : ""}
      </button>
      <div class="kb-notif__panel" id="panel-notificaciones" hidden>
        <p class="kb-notif__titulo">${icono("campana")} Notificaciones de stock</p>
        ${lista}
      </div>
    </div>`;
}

/** Notificaciones del rol activo (stock de sus ubicaciones + solicitudes). */
export function notificacionesDeSesion(usuario) {
  if (!usuario) return [];
  try {
    return notificacionesPara(usuario, {
      productos: obtener("productos"),
      inventario: obtener("inventario"),
      cajas: obtener("cajas"),
      barras: obtener("barras"),
      categorias: obtener("categorias"),
      solicitudesAlmacen: obtener("solicitudesAlmacen"),
    });
  } catch {
    // Sin capa de datos todavía (por ejemplo, pantalla de login).
    return [];
  }
}

/**
 * Cabecera común de las pantallas internas.
 * @param {string} contexto texto corto a la derecha (pantalla actual)
 * @param {object|null} usuario usuario activo, si hay sesión
 * @param {{notificaciones?: boolean}} [opciones]
 */
export function cabeceraApp(contexto = "", usuario = null, { notificaciones = false } = {}) {
  const config = obtener("config") || {};
  const logo = config.logo || "assets/img/logo.png";
  const nombre = config.nombre || config.nombreCorto || "Kokobombo";
  const lugar = config.ciudad || "Tarapoto";
  const campana = notificaciones ? campanaNotificaciones(notificacionesDeSesion(usuario)) : "";
  const bloqueUsuario = usuario
    ? `
      <div class="usuario-chip kb-user" title="${escaparHtml(usuario.nombre)} · ${NOMBRE_ROL[usuario.rol] || usuario.rol}">
        <span class="usuario-chip__avatar" aria-hidden="true">${escaparHtml(iniciales(usuario.nombre))}</span>
        <span class="usuario-chip__datos">
          <strong>${escaparHtml(usuario.nombre)}</strong>
          <small>${escaparHtml(NOMBRE_ROL[usuario.rol] || usuario.rol)}</small>
        </span>
      </div>
      <button class="kb-btn kb-btn--icon kb-btn--ghost kb-btn--legacy" type="button"
              data-accion="cerrar-sesion" aria-label="Cerrar sesión" title="Cerrar sesión">
        ${icono("salir")}
      </button>`
    : "";

  return `
    <header class="cabecera-app kb-header">
      <a class="marca kb-brand" href="#/ui" aria-label="${escaparHtml(nombre)} ${escaparHtml(lugar)}, ir al catálogo">
        <img class="marca__logo" src="${escaparHtml(logo)}" alt="" width="40" height="40">
        <span class="marca__texto">
          <strong class="marca__nombre">${escaparHtml(nombre)}</strong>
          <small class="marca__lugar">${escaparHtml(lugar)}</small>
        </span>
      </a>
      <div class="cabecera-app__acciones">
        ${contexto ? `<span class="cabecera-app__contexto">${contexto}</span>` : ""}
        ${campana}
        ${bloqueUsuario}
        ${botonTema()}
      </div>
    </header>
    ${franjaDemostracion()}`;
}

/* ---------------- Selección con chips ---------------- */

/**
 * Genera las opciones de un grupo .kb-chips a partir de una lista.
 * @param {Array<object>} lista
 * @param {{valor?: string, etiqueta?: string, tipo?: "checkbox"|"radio",
 *          seleccionados?: string[], name?: string}} [opciones]
 */
export function chipsHtml(lista, {
  valor = "id", etiqueta = "nombre", tipo = "checkbox", seleccionados = [], name = "",
} = {}) {
  const set = new Set(seleccionados || []);
  return (lista || []).map((item) => {
    const v = item[valor];
    const marcado = set.has(v);
    return `<label class="kb-chipcheck">
      <input type="${tipo}" value="${escaparHtml(v)}"${name ? ` name="${escaparHtml(name)}"` : ""}${marcado ? " checked" : ""}>
      <span>${escaparHtml(item[etiqueta] ?? v)}</span>
    </label>`;
  }).join("");
}

/* ---------------- Avisos (toast) ---------------- */

const ICONO_TIPO = { exito: "check", error: "alerta", info: "info" };

/**
 * Muestra un aviso flotante.
 * @param {string} mensaje
 * @param {{tipo?: "exito"|"error"|"info", duracion?: number}} [opciones]
 */
export function aviso(mensaje, { tipo = "info", duracion = 4200 } = {}) {
  const region = document.getElementById("avisos");
  if (!region) return;

  const elemento = document.createElement("div");
  elemento.className = `toast toast--${tipo}`;
  elemento.setAttribute("role", tipo === "error" ? "alert" : "status");

  const iconoAviso = document.createElement("span");
  iconoAviso.className = "toast__icono";
  iconoAviso.innerHTML = icono(ICONO_TIPO[tipo] || "info");

  const texto = document.createElement("p");
  texto.className = "toast__texto";
  texto.textContent = mensaje;

  const cerrar = document.createElement("button");
  cerrar.type = "button";
  cerrar.className = "toast__cerrar";
  cerrar.setAttribute("aria-label", "Cerrar aviso");
  cerrar.innerHTML = icono("equis", "icono--chico");
  cerrar.addEventListener("click", () => quitar());

  elemento.append(iconoAviso, texto, cerrar);
  region.append(elemento);

  const quitar = () => {
    if (!elemento.isConnected) return;
    elemento.classList.add("toast--saliendo");
    setTimeout(() => elemento.remove(), 180);
  };

  const temporizador = setTimeout(quitar, duracion);
  elemento.addEventListener("mouseenter", () => clearTimeout(temporizador), { once: true });

  return elemento;
}

/* ---------------- Modales ---------------- */

let focoAnterior = null;

export function abrirModal(modal) {
  if (!modal) return;
  focoAnterior = document.activeElement;
  modal.hidden = false;
  if (typeof modal.showModal === "function" && !modal.open) modal.showModal();
  document.body.style.overflow = "hidden";

  const enfocable = modal.querySelector(
    "[data-foco-inicial], button, [href], input, select, textarea",
  );
  requestAnimationFrame(() => enfocable?.focus());
}

export function cerrarModal(modal) {
  if (!modal) return;
  if (typeof modal.close === "function" && modal.open) modal.close();
  modal.hidden = true;
  document.body.style.overflow = "";

  if (focoAnterior instanceof HTMLElement) {
    focoAnterior.focus();
    focoAnterior = null;
  }
}

function modalAbierto() {
  return [...document.querySelectorAll(".modal:not([hidden])")].pop() || null;
}

function cerrarNotificaciones(bloque) {
  const panel = bloque?.querySelector(".kb-notif__panel");
  const boton = bloque?.querySelector("[data-accion='alternar-notificaciones']");
  if (panel && !panel.hidden) panel.hidden = true;
  boton?.setAttribute("aria-expanded", "false");
}

/** Inicializa el comportamiento común de modales y avisos. */
function normalizarTexto(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function iniciarComponentes() {
  document.addEventListener("click", (evento) => {
    // Campana de notificaciones: un panel por vista, se cierra al tocar fuera.
    const bloqueNotif = evento.target.closest("[data-notif]");
    document.querySelectorAll("[data-notif]").forEach((bloque) => {
      if (bloque !== bloqueNotif) cerrarNotificaciones(bloque);
    });
    const botonNotif = evento.target.closest("[data-accion='alternar-notificaciones']");
    if (botonNotif && bloqueNotif) {
      const panel = bloqueNotif.querySelector(".kb-notif__panel");
      const abierto = !panel.hidden;
      panel.hidden = abierto;
      botonNotif.setAttribute("aria-expanded", String(!abierto));
      return;
    }

    const cerrar = evento.target.closest("[data-cerrar-modal]");
    if (cerrar) {
      cerrarModal(cerrar.closest(".modal"));
      return;
    }

    const abrir = evento.target.closest("[data-abrir-modal]");
    if (abrir) {
      const modal = document.getElementById(abrir.dataset.abrirModal);
      abrirModal(modal);
      return;
    }

    if (evento.target.classList.contains("modal")) {
      cerrarModal(evento.target);
    }
  });

  // Filtro local de tablas: .kb-search input[data-filtro-tabla="#tabla-x"].
  document.addEventListener("input", (evento) => {
    const input = evento.target.closest("[data-filtro-tabla]");
    if (!input) return;
    const tabla = document.querySelector(input.dataset.filtroTabla);
    if (!tabla) return;
    const termino = normalizarTexto(input.value);
    const filas = [...tabla.querySelectorAll("tbody tr")];
    let visibles = 0;
    for (const fila of filas) {
      if (fila.dataset.filtroFijo === "true") continue;
      const coincide = !termino || normalizarTexto(fila.textContent).includes(termino);
      fila.hidden = !coincide;
      if (coincide) visibles += 1;
    }
    const seccion = input.closest("section");
    const vacio = seccion?.querySelector("[data-sin-resultados]");
    if (vacio) vacio.hidden = visibles > 0;
  });

  document.addEventListener("keydown", (evento) => {
    const modal = modalAbierto();
    if (!modal) return;

    if (evento.key === "Escape") {
      evento.preventDefault();
      cerrarModal(modal);
      return;
    }

    if (evento.key !== "Tab") return;

    // Mantiene el foco dentro del modal.
    const enfocables = [
      ...modal.querySelectorAll(
        "button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])",
      ),
    ].filter((elemento) => elemento.offsetParent !== null);

    if (!enfocables.length) return;
    const primero = enfocables[0];
    const ultimo = enfocables[enfocables.length - 1];

    if (evento.shiftKey && document.activeElement === primero) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  });
}
