/**
 * Cálculo de montos.
 * Los precios se guardan en soles con dos decimales. Todas las sumas pasan
 * por redondear2 para evitar errores de coma flotante.
 */

export function redondear2(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

export function subtotalItem(item) {
  return redondear2(Number(item.precio) * Number(item.cantidad));
}

/**
 * Calcula el monto por categoría y el total de una lista de ítems.
 * @param {Array<{categoriaId: string, precio: number, cantidad: number}>} items
 * @returns {{porCategoria: Object<string, number>, total: number}}
 */
export function calcularTotales(items = []) {
  const porCategoria = {};

  for (const item of items) {
    const subtotal = subtotalItem(item);
    porCategoria[item.categoriaId] = redondear2(
      (porCategoria[item.categoriaId] || 0) + subtotal,
    );
  }

  const total = redondear2(
    Object.values(porCategoria).reduce((suma, monto) => suma + monto, 0),
  );

  return { porCategoria, total };
}

/**
 * Diferencia entre el monto anterior y el nuevo de un subpedido ya cobrado.
 * @returns {{
 *   requiereAjuste: boolean,
 *   anterior: number,
 *   nuevo: number,
 *   diferencia: number,
 *   sentido: "cobrar" | "devolver" | "sin-cambio"
 * }}
 */
export function calcularAjuste({ anterior, nuevo, cobrado = false }) {
  const montoAnterior = redondear2(anterior);
  const montoNuevo = redondear2(nuevo);
  const diferencia = redondear2(montoNuevo - montoAnterior);

  if (!cobrado || diferencia === 0) {
    return {
      requiereAjuste: false,
      anterior: montoAnterior,
      nuevo: montoNuevo,
      diferencia,
      sentido: "sin-cambio",
    };
  }

  return {
    requiereAjuste: true,
    anterior: montoAnterior,
    nuevo: montoNuevo,
    diferencia,
    sentido: diferencia > 0 ? "cobrar" : "devolver",
  };
}
