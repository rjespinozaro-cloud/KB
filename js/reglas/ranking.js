/**
 * Ranking de productos más pedidos por semana y por mes.
 * Cuenta cantidades de subpedidos no cancelados dentro del rango.
 */

import { aFechaLocal, fechaISO } from "./programacion.js";

export function rangoSemana(fecha) {
  const valor = aFechaLocal(fecha);
  const desplazamiento = (valor.getDay() + 6) % 7;
  const desde = new Date(valor.getTime());
  desde.setDate(desde.getDate() - desplazamiento);
  const hasta = new Date(desde.getTime());
  hasta.setDate(hasta.getDate() + 6);
  return { desde: fechaISO(desde), hasta: fechaISO(hasta) };
}

export function rangoMes(fecha) {
  const valor = aFechaLocal(fecha);
  const desde = new Date(valor.getFullYear(), valor.getMonth(), 1);
  const hasta = new Date(valor.getFullYear(), valor.getMonth() + 1, 0);
  return { desde: fechaISO(desde), hasta: fechaISO(hasta) };
}

function limiteTimestamp(fechaISO_, finDelDia = false) {
  const [anio, mes, dia] = fechaISO_.split("-").map(Number);
  return finDelDia
    ? new Date(anio, mes - 1, dia, 23, 59, 59, 999).getTime()
    : new Date(anio, mes - 1, dia, 0, 0, 0, 0).getTime();
}

function dentroDelRango(fecha, desde, hasta) {
  const valor = new Date(fecha).getTime();
  if (Number.isNaN(valor)) return false;
  return valor >= limiteTimestamp(desde) && valor <= limiteTimestamp(hasta, true);
}

/**
 * @param {{pedidos: Array, subpedidos: Array, productos: Array,
 *   desde: string, hasta: string, limite?: number}} opciones
 * @returns {Array<{productoId: string, nombre: string, cantidad: number,
 *   total: number}>}
 */
export function rankingProductos({
  pedidos = [],
  subpedidos = [],
  productos = [],
  desde,
  hasta,
  limite = 5,
} = {}) {
  if (!desde || !hasta) throw new Error("El ranking requiere desde y hasta.");

  const pedidosValidos = new Set(
    pedidos
      .filter(
        (pedido) =>
          pedido.estado !== "cancelado" &&
          dentroDelRango(pedido.creadoEn, desde, hasta),
      )
      .map((pedido) => pedido.id),
  );

  const acumulado = new Map();

  for (const sub of subpedidos) {
    if (!pedidosValidos.has(sub.pedidoId) || sub.estado === "cancelado") continue;

    for (const item of sub.items || []) {
      const actual = acumulado.get(item.productoId) || {
        productoId: item.productoId,
        nombre: item.nombre,
        cantidad: 0,
        total: 0,
      };
      actual.cantidad += Number(item.cantidad) || 0;
      actual.total += Number(item.subtotal) || 0;
      acumulado.set(item.productoId, actual);
    }
  }

  const nombres = new Map(productos.map((producto) => [producto.id, producto.nombre]));

  return [...acumulado.values()]
    .map((item) => ({
      ...item,
      nombre: nombres.get(item.productoId) || item.nombre || item.productoId,
      total: Math.round((item.total + Number.EPSILON) * 100) / 100,
    }))
    .sort(
      (a, b) =>
        b.cantidad - a.cantidad ||
        b.total - a.total ||
        a.nombre.localeCompare(b.nombre, "es"),
    )
    .slice(0, limite);
}

export function rankingSemana(opciones = {}) {
  const rango = rangoSemana(opciones.fecha || new Date());
  return rankingProductos({ ...opciones, ...rango });
}

export function rankingMes(opciones = {}) {
  const rango = rangoMes(opciones.fecha || new Date());
  return rankingProductos({ ...opciones, ...rango });
}
