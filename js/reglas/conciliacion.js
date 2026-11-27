/**
 * Conciliación por producto:
 * almacén → entregado a caja → vendido → merma de caja →
 * sobrante devuelto → merma de almacén.
 *
 * Recibe cantidades iniciales y movimientos; no depende de la interfaz.
 */

import { estaCobrado } from "./estados.js";
import { ubicacionDeMerma } from "./inventario.js";

function numero(valor) {
  return Number(valor) || 0;
}

/**
 * @param {{productoId: string, cajas?: string[], almacen?: string,
 *   inicial?: Object<string, number>, movimientos?: Array,
 *   subpedidos?: Array, mermas?: Array, actual?: Object<string, number>,
 *   barras?: Array}} datos
 */
export function conciliarProducto({
  productoId,
  cajas = [],
  almacen = "almacen",
  inicial = {},
  movimientos = [],
  subpedidos = [],
  mermas = [],
  actual = {},
  barras = [],
} = {}) {
  if (!productoId) throw new Error("La conciliación requiere un producto.");

  const idsCajas = [...cajas];
  const agregarCaja = (id) => {
    if (id && id !== almacen && !idsCajas.includes(id)) idsCajas.push(id);
  };

  for (const movimiento of movimientos) {
    if (movimiento.productoId !== productoId) continue;
    if (movimiento.tipo === "entrega" && movimiento.origen === almacen) {
      agregarCaja(movimiento.destino);
    }
    if (movimiento.tipo === "devolucion" && movimiento.destino === almacen) {
      agregarCaja(movimiento.origen);
    }
  }
  for (const sub of subpedidos) {
    if (sub.items?.some((item) => item.productoId === productoId)) {
      agregarCaja(sub.cajaId);
    }
  }

  const detalleCajas = {};
  for (const cajaId of idsCajas) {
    detalleCajas[cajaId] = {
      inicial: numero(inicial[cajaId]),
      entregado: 0,
      vendido: 0,
      merma: 0,
      devuelto: 0,
      esperado: 0,
      actual: actual[cajaId] != null ? numero(actual[cajaId]) : null,
      diferencia: null,
    };
  }

  let entregadoTotal = 0;
  let devueltoTotal = 0;
  let ingresoTotal = 0;

  for (const movimiento of movimientos) {
    if (movimiento.productoId !== productoId) continue;
    const cantidad = numero(movimiento.cantidad);

    if (movimiento.tipo === "entrega" && movimiento.origen === almacen) {
      if (detalleCajas[movimiento.destino]) {
        detalleCajas[movimiento.destino].entregado += cantidad;
        entregadoTotal += cantidad;
      }
    }

    if (movimiento.tipo === "devolucion" && movimiento.destino === almacen) {
      if (detalleCajas[movimiento.origen]) {
        detalleCajas[movimiento.origen].devuelto += cantidad;
        devueltoTotal += cantidad;
      }
    }

    // Reposición de almacén (compra recibida): suma stock, no es una entrega.
    if (movimiento.tipo === "ingreso" && movimiento.destino === almacen) {
      ingresoTotal += cantidad;
    }
  }

  let vendidoTotal = 0;
  for (const sub of subpedidos) {
    if (!estaCobrado(sub.estado)) continue;
    if (!detalleCajas[sub.cajaId]) continue;
    for (const item of sub.items || []) {
      if (item.productoId !== productoId) continue;
      const cantidad = numero(item.cantidad);
      detalleCajas[sub.cajaId].vendido += cantidad;
      vendidoTotal += cantidad;
    }
  }

  let mermaCajaTotal = 0;
  let mermaAlmacen = 0;

  for (const merma of mermas) {
    if (merma.productoId !== productoId) continue;
    // Las mermas de barra pendientes todavía no afectan el reporte.
    if (merma.estado === "anulada" || merma.estado === "pendiente") continue;

    const ubicacion = ubicacionDeMerma(merma, { barras });
    const cantidad = numero(merma.cantidad);

    if (ubicacion === almacen) {
      mermaAlmacen += cantidad;
    } else if (detalleCajas[ubicacion]) {
      detalleCajas[ubicacion].merma += cantidad;
      mermaCajaTotal += cantidad;
    }
  }

  for (const detalle of Object.values(detalleCajas)) {
    detalle.esperado =
      detalle.inicial + detalle.entregado - detalle.vendido - detalle.merma - detalle.devuelto;
    if (detalle.actual != null) {
      detalle.diferencia = detalle.actual - detalle.esperado;
    }
  }

  const esperadoAlmacen =
    numero(inicial[almacen]) - entregadoTotal + devueltoTotal - mermaAlmacen + ingresoTotal;
  const actualAlmacen = actual[almacen] != null ? numero(actual[almacen]) : null;

  return {
    productoId,
    almacen: {
      inicial: numero(inicial[almacen]),
      ingreso: ingresoTotal,
      entregado: entregadoTotal,
      devuelto: devueltoTotal,
      merma: mermaAlmacen,
      esperado: esperadoAlmacen,
      actual: actualAlmacen,
      diferencia: actualAlmacen != null ? actualAlmacen - esperadoAlmacen : null,
    },
    cajas: detalleCajas,
    totales: {
      ingreso: ingresoTotal,
      entregado: entregadoTotal,
      devuelto: devueltoTotal,
      vendido: vendidoTotal,
      mermaCaja: mermaCajaTotal,
      mermaAlmacen,
    },
  };
}

/** Sobrante esperado = inicial − entregado − vendido − merma. */
export function sobranteEsperado(inicial, entregado, vendido, merma) {
  return Number(inicial) - Number(entregado) - Number(vendido) - Number(merma);
}

/** Diferencia = contado − esperado. */
export function diferenciaSobrante(contado, esperado) {
  return Number(contado) - Number(esperado);
}

/**
 * Último turno cerrado de una caja antes de la fecha indicada.
 * Se usa para comparar el conteo inicial de la apertura con el conteo final
 * del cierre anterior.
 */
export function turnoAnteriorCerrado(turnos = [], cajaId, fecha = null) {
  const candidatos = turnos.filter(
    (turno) => turno
      && turno.cajaId === cajaId
      && turno.estado === "cerrado"
      && turno.fecha
      && (!fecha || turno.fecha < fecha),
  );
  candidatos.sort(
    (a, b) => String(b.fecha).localeCompare(String(a.fecha))
      || String(b.cerradoEn || "").localeCompare(String(a.cerradoEn || "")),
  );
  return candidatos[0] || null;
}

/**
 * Compara el conteo inicial con el conteo final del turno anterior.
 * Devuelve una fila por producto presente en cualquiera de los dos conteos.
 * @returns {Array<{productoId: string, anterior: number|null,
 *   inicial: number|null, diferencia: number|null}>}
 */
export function compararApertura(turnoAnterior, conteoInicial = {}) {
  const anterior = turnoAnterior?.conteoFinal || {};
  const ids = new Set([
    ...Object.keys(anterior),
    ...Object.keys(conteoInicial || {}),
  ]);

  return [...ids].sort().map((productoId) => {
    const previo = anterior[productoId] != null ? Number(anterior[productoId]) : null;
    const inicial = conteoInicial?.[productoId] != null
      ? Number(conteoInicial[productoId])
      : null;
    return {
      productoId,
      anterior: previo,
      inicial,
      diferencia: previo != null && inicial != null ? inicial - previo : null,
    };
  });
}
