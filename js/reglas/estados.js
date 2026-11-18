/**
 * Máquina de estados de pedidos y subpedidos.
 *
 * Flujo normal del subpedido:
 * pendiente-cobro → cobrado → pendiente → en-proceso → por-entregar → entregado
 *
 * Se puede cancelar un subpedido antes de que empiece la preparación
 * (pendiente-cobro o pendiente). El pedido general es una cabecera: su estado
 * se resume desde sus subpedidos, ignorando los cancelados.
 */

export const ESTADOS_PEDIDO = [
  "creado",
  "pendiente-cobro",
  "cobrado",
  "pendiente",
  "en-proceso",
  "por-entregar",
  "entregado",
  "cancelado",
];

export const ESTADOS_SUBPEDIDO = [
  "pendiente-cobro",
  "cobrado",
  "pendiente",
  "en-proceso",
  "por-entregar",
  "entregado",
  "cancelado",
];

const TRANSICIONES_SUBPEDIDO = {
  "pendiente-cobro": ["cobrado", "cancelado"],
  cobrado: ["pendiente"],
  pendiente: ["en-proceso", "cancelado"],
  "en-proceso": ["por-entregar"],
  "por-entregar": ["entregado"],
  entregado: [],
  cancelado: [],
};

const TRANSICIONES_PEDIDO = {
  creado: ["pendiente-cobro", "cancelado"],
  "pendiente-cobro": ["cobrado", "cancelado"],
  cobrado: ["pendiente"],
  pendiente: ["en-proceso", "cancelado"],
  "en-proceso": ["por-entregar"],
  "por-entregar": ["entregado"],
  entregado: [],
  cancelado: [],
};

// Orden de avance para resumir la cabecera.
const ORDEN_AVANCE = {
  "pendiente-cobro": 1,
  cobrado: 2,
  pendiente: 3,
  "en-proceso": 4,
  "por-entregar": 5,
  entregado: 6,
};

const ESTADO_POR_ORDEN = {
  1: "pendiente-cobro",
  2: "cobrado",
  3: "pendiente",
  4: "en-proceso",
  5: "por-entregar",
  6: "entregado",
};

function transiciones(tipo) {
  return tipo === "pedido" ? TRANSICIONES_PEDIDO : TRANSICIONES_SUBPEDIDO;
}

export function esEstadoValido(estado, tipo = "subpedido") {
  const lista = tipo === "pedido" ? ESTADOS_PEDIDO : ESTADOS_SUBPEDIDO;
  return lista.includes(estado);
}

/** Indica si se puede pasar de un estado al siguiente. */
export function transicionValida(estado, siguiente, tipo = "subpedido") {
  if (!esEstadoValido(estado, tipo) || !esEstadoValido(siguiente, tipo)) {
    return false;
  }
  return (transiciones(tipo)[estado] || []).includes(siguiente);
}

/** Devuelve el siguiente estado del flujo o null si no hay avance. */
export function siguienteEstado(estado, tipo = "subpedido") {
  const avance = (transiciones(tipo)[estado] || []).find(
    (siguiente) => siguiente !== "cancelado",
  );
  return avance || null;
}

/** Avanza un estado; lanza error si la transición no es válida. */
export function avanzarEstado(estado, tipo = "subpedido") {
  const siguiente = siguienteEstado(estado, tipo);
  if (!siguiente) {
    throw new Error(`El estado "${estado}" no tiene un avance válido.`);
  }
  return siguiente;
}

/** Estados en los que la preparación ya comenzó y el pedido queda bloqueado. */
export function estaEnProcesoOPosterior(estado) {
  return ["en-proceso", "por-entregar", "entregado"].includes(estado);
}

/** Estados que ya cuentan como venta (el cobro fue confirmado). */
export function estaCobrado(estado) {
  return ["cobrado", "pendiente", "en-proceso", "por-entregar", "entregado"].includes(
    estado,
  );
}

export function sePuedeCancelar(estado, tipo = "subpedido") {
  return transicionValida(estado, "cancelado", tipo);
}

/**
 * Resume el estado de la cabecera a partir de sus subpedidos.
 * - Sin subpedidos: "creado".
 * - Todos cancelados: "cancelado".
 * - Si hay varios activos, manda el menos avanzado.
 * @param {Array<{estado: string}>} subpedidos
 */
export function resumirEstadoPedido(subpedidos = []) {
  if (!subpedidos.length) return "creado";

  const activos = subpedidos.filter(
    (subpedido) => subpedido.estado !== "cancelado",
  );

  if (!activos.length) return "cancelado";

  let minimo = Infinity;
  for (const subpedido of activos) {
    const orden = ORDEN_AVANCE[subpedido.estado];
    if (!orden) {
      throw new Error(`Estado de subpedido desconocido: ${subpedido.estado}`);
    }
    minimo = Math.min(minimo, orden);
  }

  return ESTADO_POR_ORDEN[minimo];
}

/**
 * Estado visual de una mesa para el mapa del mozo.
 *
 * - "entregar": tiene al menos un pedido activo listo para entregar.
 * - "ocupada": tiene pedidos activos o la mesa está marcada como ocupada.
 * - "libre": sin pedidos activos y la mesa está libre.
 *
 * Los pedidos recibidos traen su estado ya resumido en la cabecera.
 * @param {{id: string, estado?: string}} mesa
 * @param {Array<{mesaId: string, estado: string}>} pedidos
 * @returns {{estado: "libre"|"ocupada"|"entregar", pedidosActivos: number}}
 */
export function estadoVisualMesa(mesa, pedidos = []) {
  const activos = pedidos.filter(
    (pedido) =>
      pedido.mesaId === mesa?.id &&
      !["entregado", "cancelado"].includes(pedido.estado),
  );

  const ocupada = mesa?.estado === "ocupada" || activos.length > 0;
  const entregar = activos.some((pedido) => pedido.estado === "por-entregar");

  return {
    estado: entregar ? "entregar" : ocupada ? "ocupada" : "libre",
    pedidosActivos: activos.length,
  };
}
