/**
 * Reportes de caja (planificación §8).
 *
 * Reglas puras: reciben las colecciones y devuelven las filas del reporte,
 * los montos por método de pago y por categoría. Las vistas solo pintan.
 */

import { estaCobrado } from "./estados.js";
import { stockDe, ubicacionDeMerma } from "./inventario.js";

function numero(valor) {
  return Number(valor) || 0;
}

function enFecha(texto, fecha) {
  return !fecha || String(texto || "").startsWith(fecha);
}

function cajasDelProducto(producto, categorias, cajaId) {
  const categoria = categorias.find((c) => c.id === producto.categoriaId);
  return categoria?.cajaId === cajaId;
}

/**
 * Reporte por producto y turno de una caja.
 * Esperado = inicial + entregado − vendido − merma − devuelto.
 * Diferencia = contado − esperado (solo si ya hay conteo final).
 */
export function reporteCaja({
  cajaId,
  fecha = null,
  productos = [],
  categorias = [],
  inventario = [],
  movimientos = [],
  subpedidos = [],
  cobros = [],
  mermas = [],
  turnos = [],
  barras = [],
  incluirInsumos = false,
} = {}) {
  const turno = turnos.find(
    (t) => t.cajaId === cajaId && (!fecha || t.fecha === fecha),
  );

  const cobrosDeCaja = cobros.filter(
    (c) => c.cajaId === cajaId && enFecha(c.hora, fecha),
  );
  const idsCobrados = new Set(cobrosDeCaja.map((c) => c.subpedidoId));

  const filas = [];
  for (const producto of productos) {
    if (!cajasDelProducto(producto, categorias, cajaId)) continue;
    if (producto.esInsumo && !incluirInsumos) continue;

    let vendido = 0;
    for (const sub of subpedidos) {
      if (sub.cajaId !== cajaId || !idsCobrados.has(sub.id)) continue;
      if (!estaCobrado(sub.estado)) continue;
      for (const item of sub.items || []) {
        if (item.productoId === producto.id) vendido += numero(item.cantidad);
      }
    }

    let merma = 0;
    for (const m of mermas) {
      if (m.productoId !== producto.id || !enFecha(m.fecha, fecha)) continue;
      if (m.estado === "pendiente" || m.estado === "anulada" || m.estado === "observada") {
        continue;
      }
      try {
        if (ubicacionDeMerma(m, { barras }) === cajaId) merma += numero(m.cantidad);
      } catch {
        // Una merma antigua sin ubicación válida no debe romper el reporte.
      }
    }

    let entregado = 0;
    let devuelto = 0;
    const abiertoTurno = turno?.abiertoEn ? new Date(turno.abiertoEn).getTime() : null;
    for (const mov of movimientos) {
      if (mov.productoId !== producto.id) continue;
      if (turno && mov.turnoId && mov.turnoId !== turno.id) continue;
      // El conteo inicial ya incluye lo entregado antes de abrir el turno.
      // Solo se suman movimientos posteriores a la apertura.
      if (!turno || abiertoTurno == null) continue;
      if (new Date(mov.fecha).getTime() <= abiertoTurno) continue;
      if (mov.tipo === "entrega" && mov.destino === cajaId) entregado += numero(mov.cantidad);
      if (mov.tipo === "devolucion" && mov.origen === cajaId) devuelto += numero(mov.cantidad);
    }

    const inicialTurno = turno?.conteoInicial?.[producto.id];
    const inicial = inicialTurno != null
      ? numero(inicialTurno)
      : stockDe(inventario, producto.id, cajaId);
    const esperado = inicial + entregado - vendido - merma - devuelto;
    const contadoTurno = turno?.conteoFinal?.[producto.id];
    const contado = contadoTurno != null ? numero(contadoTurno) : null;
    const diferencia = contado != null ? contado - esperado : null;

    filas.push({
      producto,
      inicial,
      entregado,
      vendido,
      merma,
      devuelto,
      esperado,
      contado,
      diferencia,
    });
  }

  const porMetodo = { POS: 0, efectivo: 0 };
  const porCategoria = {};
  let totalVendido = 0;
  for (const cobro of cobrosDeCaja) {
    // Los cobros nuevos traen montoPos y montoEfectivo; los antiguos se leen desde metodo/monto.
    const montoCobro = numero(cobro.monto);
    const porPos = numero(cobro.montoPos ?? (cobro.metodo === "POS" ? montoCobro : 0));
    const porEfectivo = numero(cobro.montoEfectivo ?? (cobro.metodo === "efectivo" ? montoCobro : 0));
    porMetodo.POS += porPos;
    porMetodo.efectivo += porEfectivo;
    totalVendido += montoCobro;
    const sub = subpedidos.find((s) => s.id === cobro.subpedidoId);
    for (const item of sub?.items || []) {
      porCategoria[item.categoriaId] =
        (porCategoria[item.categoriaId] || 0) + numero(item.subtotal);
    }
  }

  return {
    turno: turno || null,
    filas,
    porMetodo,
    porCategoria,
    totalVendido,
    cobros: cobrosDeCaja,
  };
}
