/**
 * Inventario y mermas.
 *
 * Una merma descuenta stock de su ubicación pero no cuenta como venta.
 * Las mermas de barra descuentan el stock de la caja vinculada a la barra.
 */

export const MOTIVOS_MERMA = [
  "Rotura",
  "Derrame",
  "Error de preparación",
  "Vencido",
  "Devolución del cliente",
  "Cortesía",
  "Pérdida",
  "Otro",
];

const TIPOS_UBICACION = ["almacen", "caja", "barra"];

export function validarMerma(merma = {}) {
  const errores = [];
  if (!merma.productoId) errores.push("Falta el producto.");
  if (!Number.isInteger(Number(merma.cantidad)) || Number(merma.cantidad) <= 0) {
    errores.push("La cantidad debe ser un entero mayor que cero.");
  }
  if (!MOTIVOS_MERMA.includes(merma.motivo)) {
    errores.push("El motivo no es válido.");
  }
  if (!TIPOS_UBICACION.includes(merma.ubicacionTipo)) {
    errores.push("La ubicación no es válida.");
  }
  // `usuarioId` llega en el borrador; `registradoPor` es el campo guardado.
  if (!merma.usuarioId && !merma.registradoPor) {
    errores.push("Falta el usuario que registra la merma.");
  }
  if (
    (merma.ubicacionTipo === "caja" || merma.ubicacionTipo === "barra") &&
    !merma.ubicacionId
  ) {
    errores.push("Falta la caja o la barra de la merma.");
  }

  return { valida: errores.length === 0, errores };
}

/**
 * Ubicación física del stock que descuenta una merma.
 * Las mermas de barra salen de la caja vinculada a la barra.
 */
export function ubicacionDeMerma(merma, { barras = [] } = {}) {
  if (merma.ubicacionTipo === "almacen") return "almacen";
  if (merma.ubicacionTipo === "caja") return merma.ubicacionId;

  if (merma.ubicacionTipo === "barra") {
    const barra = barras.find((b) => b.id === merma.ubicacionId);
    if (!barra?.cajaId) {
      throw new Error(`La barra ${merma.ubicacionId} no tiene caja vinculada.`);
    }
    return barra.cajaId;
  }

  throw new Error(`Ubicación de merma desconocida: ${merma.ubicacionTipo}`);
}

export function stockDe(inventario = [], productoId, ubicacion) {
  return inventario
    .filter(
      (registro) =>
        registro.productoId === productoId && registro.ubicacion === ubicacion,
    )
    .reduce((total, registro) => total + Number(registro.cantidad || 0), 0);
}

/**
 * Descuenta una merma del inventario sin mutar la colección original.
 * @returns {{ok: true, inventario: Array, ubicacion: string,
 *   stockAnterior: number, stockNuevo: number} |
 *   {ok: false, motivo: string}}
 */
export function aplicarMerma(inventario = [], merma, { barras = [] } = {}) {
  const validacion = validarMerma(merma);
  if (!validacion.valida) {
    return { ok: false, motivo: validacion.errores.join(" ") };
  }

  const ubicacion = ubicacionDeMerma(merma, { barras });
  const cantidad = Number(merma.cantidad);
  const stockAnterior = stockDe(inventario, merma.productoId, ubicacion);

  if (stockAnterior < cantidad) {
    return {
      ok: false,
      motivo: `Stock insuficiente: hay ${stockAnterior} y se intenta descontar ${cantidad}.`,
    };
  }

  let restante = cantidad;
  const nuevo = inventario.map((registro) => {
    if (
      restante <= 0 ||
      registro.productoId !== merma.productoId ||
      registro.ubicacion !== ubicacion
    ) {
      return registro;
    }

    const disponible = Number(registro.cantidad || 0);
    const descuento = Math.min(disponible, restante);
    restante -= descuento;
    return { ...registro, cantidad: disponible - descuento };
  });

  return {
    ok: true,
    inventario: nuevo,
    ubicacion,
    stockAnterior,
    stockNuevo: stockAnterior - cantidad,
  };
}

/**
 * Crea el registro de una merma. Las de barra quedan pendientes de
 * confirmación; las de caja y almacén se consideran confirmadas.
 */
export function crearMerma(datos) {
  const validacion = validarMerma(datos);
  if (!validacion.valida) {
    throw new Error(validacion.errores.join(" "));
  }

  return {
    id: datos.id,
    productoId: datos.productoId,
    cantidad: Number(datos.cantidad),
    motivo: datos.motivo,
    observacion: datos.observacion || "",
    registradoPor: datos.usuarioId,
    ubicacionTipo: datos.ubicacionTipo,
    ubicacionId:
      datos.ubicacionTipo === "almacen" ? "almacen" : datos.ubicacionId,
    fecha: datos.fecha || new Date().toISOString(),
    turnoId: datos.turnoId || null,
    pedidoId: datos.pedidoId || null,
    estado: datos.ubicacionTipo === "barra" ? "pendiente" : "confirmada",
    confirmadoPor: datos.confirmadoPor || null,
  };
}

