/**
 * Permisos de edición de pedidos.
 *
 * Se puede editar mientras la preparación no haya comenzado:
 * - pedido en caja (pendiente-cobro),
 * - o ya cobrado / en la cola de barra pero todavía "pendiente".
 * Solo mozos del mismo sector. Si ya estaba cobrado, la diferencia se
 * devuelve como ajuste por cobrar o por devolver.
 */

import { calcularAjuste, calcularTotales } from "./montos.js";
import { dividirEnSubpedidos } from "./enrutamiento.js";
import { estaEnProcesoOPosterior } from "./estados.js";
import { mozoPuedeVerSector } from "./programacion.js";

function estadoBloquea(estado) {
  return estaEnProcesoOPosterior(estado) || estado === "cancelado";
}

/**
 * @returns {{permitida: boolean, motivo: string}}
 */
export function puedeEditarPedido({
  pedido,
  subpedidos = [],
  usuario,
  programacion = [],
  fecha = null,
} = {}) {
  if (!pedido) return { permitida: false, motivo: "Pedido inexistente." };
  if (!usuario) return { permitida: false, motivo: "Se requiere una sesión." };
  if (usuario.rol !== "mozo") {
    return { permitida: false, motivo: "Solo un mozo puede editar pedidos." };
  }
  if (pedido.estado === "cancelado") {
    return { permitida: false, motivo: "El pedido está cancelado." };
  }
  if (estadoBloquea(pedido.estado)) {
    return {
      permitida: false,
      motivo: "La preparación ya comenzó; el pedido está bloqueado.",
    };
  }

  const propios = subpedidos.filter((sub) => sub.pedidoId === pedido.id);
  const activos = propios.filter((sub) => sub.estado !== "cancelado");

  if (!propios.length && pedido.estado !== "creado") {
    return { permitida: false, motivo: "El pedido no tiene subpedidos activos." };
  }
  if (propios.length && !activos.length) {
    return { permitida: false, motivo: "Todos los subpedidos están cancelados." };
  }
  if (activos.some((sub) => estadoBloquea(sub.estado))) {
    return {
      permitida: false,
      motivo: "Un subpedido ya está en preparación o fue entregado.",
    };
  }

  const referencia = fecha || pedido.creadoEn || new Date();
  if (
    !mozoPuedeVerSector(usuario, pedido.sectorId, {
      programacion,
      fecha: referencia,
    })
  ) {
    return {
      permitida: false,
      motivo: "El mozo no pertenece al sector del pedido.",
    };
  }

  return { permitida: true, motivo: "Editable." };
}

/**
 * Calcula el resultado de una edición sin tocar los datos: nuevos
 * subpedidos, totales y ajustes si ya había cobro.
 * @returns {{ok: false, motivo: string} | {
 *   ok: true,
 *   subpedidos: Array,
 *   totales: {porCategoria: Object, total: number},
 *   ajustes: Array<{cajaId: string, subpedidoId: string|null,
 *     anterior: number, nuevo: number, diferencia: number,
 *     sentido: "cobrar"|"devolver"|"sin-cambio"}>
 * }}
 */
export function planificarEdicion({
  pedido,
  subpedidos = [],
  items = [],
  usuario,
  catalogo,
  programacion = [],
  fecha = null,
} = {}) {
  const permiso = puedeEditarPedido({
    pedido,
    subpedidos,
    usuario,
    programacion,
    fecha,
  });
  if (!permiso.permitida) return { ok: false, motivo: permiso.motivo };
  if (!items.length) {
    return { ok: false, motivo: "La edición no puede quedar vacía." };
  }

  const nuevos = dividirEnSubpedidos(items, catalogo);
  const anteriores = subpedidos.filter(
    (sub) => sub.pedidoId === pedido.id && sub.estado !== "cancelado",
  );
  const mapaAnteriores = new Map(anteriores.map((sub) => [sub.cajaId, sub]));
  const cajasNuevas = new Set(nuevos.map((sub) => sub.cajaId));
  const ajustes = [];

  for (const sub of nuevos) {
    const anterior = mapaAnteriores.get(sub.cajaId);
    const yaCobrado =
      Boolean(anterior?.cobroId) ||
      ["cobrado", "pendiente"].includes(anterior?.estado);

    const ajuste = calcularAjuste({
      anterior: anterior?.monto || 0,
      nuevo: sub.monto,
      cobrado: yaCobrado,
    });

    if (ajuste.requiereAjuste) {
      ajustes.push({
        cajaId: sub.cajaId,
        subpedidoId: anterior?.id || null,
        ...ajuste,
      });
    }
  }

  // Subpedidos que desaparecen porque ya no hay ítems de esa caja.
  for (const anterior of anteriores) {
    if (cajasNuevas.has(anterior.cajaId)) continue;
    const yaCobrado =
      Boolean(anterior.cobroId) ||
      ["cobrado", "pendiente"].includes(anterior.estado);
    const ajuste = calcularAjuste({
      anterior: anterior.monto,
      nuevo: 0,
      cobrado: yaCobrado,
    });
    if (ajuste.requiereAjuste) {
      ajustes.push({
        cajaId: anterior.cajaId,
        subpedidoId: anterior.id,
        ...ajuste,
      });
    }
  }

  return {
    ok: true,
    subpedidos: nuevos,
    totales: calcularTotales(nuevos.flatMap((sub) => sub.items)),
    ajustes,
  };
}
