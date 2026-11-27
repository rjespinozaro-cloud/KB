/**
 * Alertas de stock y notificaciones.
 *
 * Cada producto tiene dos niveles de mínimo/máximo:
 *   - Almacén (relleno): `minStock` / `maxStock`.
 *   - Caja o barra:      `minStockCaja` / `maxStockCaja`.
 *
 * El stock de una barra vive en la caja vinculada a esa barra (mismo criterio
 * que las mermas), así que una barra "lee" el inventario de su caja.
 *
 * Reglas puras: reciben colecciones y devuelven listas; las vistas solo pintan.
 */

import { stockDe } from "./inventario.js";

const NOMBRE_TIPO = {
  almacen: "Almacén",
  caja: "Caja",
  barra: "Barra",
};

/** Mínimos y máximos aplicables a un producto en una ubicación. */
export function limitesDe(producto = {}, ubicacionTipo = "almacen") {
  if (ubicacionTipo === "almacen") {
    return {
      min: Number(producto.minStock || 0),
      max: Number(producto.maxStock || 0),
    };
  }
  return {
    min: Number(producto.minStockCaja ?? producto.minStock ?? 0),
    max: Number(producto.maxStockCaja ?? producto.maxStock ?? 0),
  };
}

/** Ubicación de inventario que alimenta cada barra: su caja vinculada. */
function stockDeBarra(barra, cajas) {
  if (barra.cajaId) return barra.cajaId;
  const conBarra = (cajas || []).find((c) => (c.barraIds || []).includes(barra.id));
  return conBarra?.id || null;
}

export function ubicacionAlmacen() {
  return { tipo: "almacen", id: "almacen", etiqueta: "Almacén", stock: "almacen" };
}

export function ubicacionCaja(caja, categorias = []) {
  if (!caja) return null;
  const ids = new Set(caja.categoriaIds || []);
  for (const categoria of categorias) {
    if (categoria.cajaId === caja.id) ids.add(categoria.id);
  }
  return {
    tipo: "caja",
    id: caja.id,
    etiqueta: caja.nombre || caja.id,
    stock: caja.id,
    categoriaIds: [...ids],
    barraIds: caja.barraIds || (caja.barraId ? [caja.barraId] : []),
  };
}

export function ubicacionBarra(barra, cajas = [], categorias = []) {
  if (!barra) return null;
  const caja = (cajas || []).find((c) => c.id === barra.cajaId)
    || (cajas || []).find((c) => (c.barraIds || []).includes(barra.id));
  const ids = new Set(barra.categoriaIds || []);
  for (const categoria of categorias) {
    if (categoria.barraId === barra.id) ids.add(categoria.id);
  }
  // Compatibilidad: barras antiguas sin categorías propias usan las de su caja.
  if (!ids.size && caja) {
    for (const id of caja.categoriaIds || []) ids.add(id);
  }
  return {
    tipo: "barra",
    id: barra.id,
    etiqueta: barra.nombre || barra.id,
    stock: stockDeBarra(barra, cajas),
    categoriaIds: [...ids],
    cajaId: caja?.id || barra.cajaId || null,
  };
}

/**
 * Alertas de stock de una lista de ubicaciones.
 * @param {{productos?: Array, inventario?: Array, ubicaciones?: Array}} datos
 * @returns {Array<{clave: string, tipo: string, ubicacion: string,
 *   etiqueta: string, producto: object, cantidad: number, min: number,
 *   max: number, nivel: "bajo"|"alto"}>}
 */
export function alertasStock({ productos = [], inventario = [], ubicaciones = [] } = {}) {
  const salida = [];

  for (const ubicacion of ubicaciones) {
    if (!ubicacion || !ubicacion.stock) continue;

    for (const producto of productos) {
      if (producto.activo === false) continue;
      if (ubicacion.categoriaIds && ubicacion.categoriaIds.length
        && !ubicacion.categoriaIds.includes(producto.categoriaId)) continue;

      const { min, max } = limitesDe(producto, ubicacion.tipo);
      const cantidad = stockDe(inventario, producto.id, ubicacion.stock);
      // "Llegó al mínimo" incluye el valor exacto del límite.
      const debajoMinimo = min > 0 && cantidad <= min;
      const sobreMaximo = max > 0 && cantidad > max;
      if (!debajoMinimo && !sobreMaximo) continue;

      salida.push({
        clave: `${ubicacion.tipo}:${ubicacion.id}:${producto.id}`,
        tipo: ubicacion.tipo,
        ubicacion: ubicacion.id,
        etiqueta: ubicacion.etiqueta,
        etiquetaTipo: NOMBRE_TIPO[ubicacion.tipo] || ubicacion.tipo,
        producto,
        stock: ubicacion.stock,
        cantidad,
        min,
        max,
        nivel: debajoMinimo ? "bajo" : "alto",
      });
    }
  }

  return salida.sort((a, b) => {
    if (a.nivel !== b.nivel) return a.nivel === "bajo" ? -1 : 1;
    return a.etiqueta.localeCompare(b.etiqueta)
      || a.producto.nombre.localeCompare(b.producto.nombre);
  });
}

function alertaANotificacion(alerta) {
  const bajo = alerta.nivel === "bajo";
  return {
    clave: `stock:${alerta.clave}`,
    tipo: "stock",
    nivel: bajo ? "critico" : "aviso",
    icono: bajo ? "campana" : "alerta",
    titulo: `${alerta.producto.nombre} · ${alerta.etiqueta}`,
    detalle: bajo
      ? `${alerta.cantidad} en stock (mínimo ${alerta.min}).`
      : `${alerta.cantidad} en stock (máximo ${alerta.max}).`,
  };
}

function solicitudesAavisos(solicitudes = [], titulo = "Solicitud de reposición") {
  return solicitudes.map((s) => ({
    clave: `solicitud:${s.id}`,
    tipo: "solicitud",
    nivel: s.estado === "pendiente" ? "aviso" : "info",
    icono: s.estado === "pendiente" ? "reloj" : s.estado === "aprobada" ? "doble-check" : "equis",
    titulo: `${titulo} · ${s.destinoEtiqueta || s.destino}`,
    detalle: `${s.cantidad} u. · ${s.estado}.`,
  }));
}

/**
 * Notificaciones visibles para la sesión actual.
 * Cajero ve su caja y sus barras; barra ve sus barras; administración y
 * almacén ven todo (incluidas las solicitudes pendientes).
 * @param {object|null} usuario
 * @param {{productos?: Array, inventario?: Array, cajas?: Array,
 *   barras?: Array, solicitudesAlmacen?: Array}} datos
 */
export function notificacionesPara(usuario, datos = {}) {
  if (!usuario) return [];
  const {
    productos = [], inventario = [], cajas = [], barras = [], categorias = [],
    solicitudesAlmacen = [],
  } = datos;

  const ubicaciones = [];
  const solicitudes = [];
  const verTodo = ["administrador", "almacen"].includes(usuario.rol);

  if (verTodo) {
    ubicaciones.push(ubicacionAlmacen());
    for (const caja of cajas) {
      const ubicacion = ubicacionCaja(caja, categorias);
      if (ubicacion) ubicaciones.push(ubicacion);
    }
    for (const barra of barras) {
      const ubicacion = ubicacionBarra(barra, cajas, categorias);
      if (ubicacion) ubicaciones.push(ubicacion);
    }
    solicitudes.push(...solicitudesAlmacen.filter((s) => s.estado === "pendiente"));
  } else if (usuario.rol === "cajero") {
    const caja = cajas.find((c) => c.id === usuario.cajaId);
    const ubicacion = ubicacionCaja(caja, categorias);
    if (ubicacion) {
      ubicaciones.push(ubicacion);
      for (const id of ubicacion.barraIds) {
        const barra = barras.find((b) => b.id === id);
        const deBarra = ubicacionBarra(barra, cajas, categorias);
        if (deBarra) ubicaciones.push(deBarra);
      }
    }
    solicitudes.push(...solicitudesAlmacen.filter(
      (s) => s.destino === usuario.cajaId && s.estado !== "rechazada",
    ));
  } else if (usuario.rol === "bartender" || usuario.rol === "atencion_barra") {
    for (const barra of barras.filter((b) => b.id === usuario.barraId)) {
      const deBarra = ubicacionBarra(barra, cajas, categorias);
      if (deBarra) {
        ubicaciones.push(deBarra);
        const caja = cajas.find((c) => c.id === deBarra.stock);
        const deCaja = ubicacionCaja(caja, categorias);
        if (deCaja) ubicaciones.push(deCaja);
      }
    }
  } else {
    return [];
  }

  // Una barra lee el mismo stock que su caja: evita avisos duplicados.
  // Administración/caja prefieren la etiqueta de la caja; el personal de
  // barra prefiere la etiqueta de su barra, que es la que reconoce.
  const prefiereBarra = ["bartender", "atencion_barra"].includes(usuario.rol);
  const prioridadTipo = (tipo) => {
    if (prefiereBarra) return tipo === "barra" ? 0 : tipo === "caja" ? 1 : 2;
    return tipo === "caja" ? 0 : tipo === "barra" ? 1 : 2;
  };

  const porStock = new Map();
  for (const alerta of alertasStock({ productos, inventario, ubicaciones })) {
    const clave = `${alerta.stock}:${alerta.producto.id}`;
    const previa = porStock.get(clave);
    if (!previa || prioridadTipo(alerta.tipo) < prioridadTipo(previa.tipo)) {
      porStock.set(clave, alerta);
    }
  }

  const alertas = [...porStock.values()].map(alertaANotificacion);
  return [...alertas, ...solicitudesAavisos(solicitudes)];
}
