/** Formatos de moneda y fecha para la interfaz. */

import { obtener } from "./datos.js";

let _configCache = null;
function getConfig() {
  if (!_configCache) {
    _configCache = obtener("config");
  }
  return _configCache;
}

export function formatearMoneda(valor) {
  const monto = Number(valor) || 0;
  const config = getConfig();
  const currency = config?.moneda || "PEN";
  const simbolo = config?.simboloMoneda || "S/";
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(monto)
    .replace(currency, simbolo)
    .replace(/\u00a0/g, " ");
}

function aFecha(fecha) {
  if (fecha instanceof Date) return fecha;
  if (typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    const [anio, mes, dia] = fecha.split("-").map(Number);
    return new Date(anio, mes - 1, dia);
  }
  return new Date(fecha);
}

export function formatearFecha(fecha, { corta = false } = {}) {
  const valor = aFecha(fecha);
  if (Number.isNaN(valor.getTime())) return String(fecha);
  return new Intl.DateTimeFormat("es-PE", {
    weekday: corta ? undefined : "long",
    day: "2-digit",
    month: corta ? "short" : "long",
    year: "numeric",
  }).format(valor);
}

/** Solo el día de la semana (ej. "Domingo"), para resaltar en negrita. */
export function formatearFechaDia(fecha) {
  const valor = aFecha(fecha);
  if (Number.isNaN(valor.getTime())) return String(fecha);
  return new Intl.DateTimeFormat("es-PE", { weekday: "long" }).format(valor);
}

/** Fecha sin el día de la semana (ej. "15 de noviembre de 2026"). */
export function formatearFechaSinDia(fecha) {
  const valor = aFecha(fecha);
  if (Number.isNaN(valor.getTime())) return String(fecha);
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(valor);
}

export function formatearHora(fecha) {
  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "";
  return new Intl.DateTimeFormat("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(valor);
}

export function capitalizar(texto) {
  const valor = String(texto || "");
  return valor.charAt(0).toUpperCase() + valor.slice(1);
}
