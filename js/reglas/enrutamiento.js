/**
 * Enrutamiento por categoría.
 *
 * Cada categoría pertenece a una caja y cada caja declara sus barras
 * disponibles (la primera es el destino por defecto).
 * Los ítems de un pedido se agrupan por caja: si dos categorías van a la
 * misma caja, forman un solo subpedido.
 */

import { calcularTotales, subtotalItem } from "./montos.js";

function buscarProducto(productos, productoId) {
  const producto = (productos || []).find((p) => p.id === productoId);
  if (!producto) throw new Error(`Producto desconocido: ${productoId}`);
  return producto;
}

function buscarCategoria(categorias, categoriaId) {
  const categoria = (categorias || []).find((c) => c.id === categoriaId);
  if (!categoria) throw new Error(`Categoría desconocida: ${categoriaId}`);
  return categoria;
}

function buscarCaja(cajas, cajaId) {
  const caja = (cajas || []).find((c) => c.id === cajaId);
  if (!caja) throw new Error(`Caja desconocida: ${cajaId}`);
  return caja;
}

/**
 * Barras disponibles de una caja. Soporta el formato nuevo (`barraIds`) y el
 * antiguo (`barraId` único).
 */
export function barrasDisponibles(caja) {
  if (!caja) return [];
  if (Array.isArray(caja.barraIds) && caja.barraIds.length) return [...caja.barraIds];
  return caja.barraId ? [caja.barraId] : [];
}

/**
 * Barra de destino de los subpedidos: la primera barra disponible.
 * Las demás quedan como respaldo de atención de esa caja.
 */
export function barraPrincipal(caja) {
  return barrasDisponibles(caja)[0] || null;
}

/**
 * Barra que debe atender una categoría dentro de una caja.
 * Se usa `categoria.barraId` (la barra real configurada para esa categoría);
 * si la caja no la tiene entre sus barras disponibles, se cae a la primera.
 * Así un bartender solo recibe las categorías de su barra y no las de
 * atención en barra, aunque la caja tenga varias barras.
 */
export function barraParaCategoria(categoria, caja) {
  const disponibles = barrasDisponibles(caja);
  if (categoria?.barraId && disponibles.includes(categoria.barraId)) {
    return categoria.barraId;
  }
  return disponibles[0] || null;
}

/**
 * Convierte un ítem del carrito en un ítem con nombre, precio y subtotal.
 * Acepta ítems ya resueltos o solo {productoId, cantidad}.
 */
export function resolverItem(item, productos) {
  const cantidad = Number(item.cantidad);
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    throw new Error(`Cantidad inválida para ${item.productoId}: ${item.cantidad}`);
  }

  if (item.categoriaId && item.precio != null) {
    return {
      productoId: item.productoId,
      nombre: item.nombre || item.productoId,
      categoriaId: item.categoriaId,
      precio: Number(item.precio),
      cantidad,
      subtotal: subtotalItem(item),
    };
  }

  const producto = buscarProducto(productos, item.productoId);
  const resuelto = {
    productoId: producto.id,
    nombre: producto.nombre,
    categoriaId: producto.categoriaId,
    precio: producto.precio,
    cantidad,
  };
  return { ...resuelto, subtotal: subtotalItem(resuelto) };
}

/**
 * Divide un carrito en subpedidos, uno por caja y barra de destino.
 * Si dos categorías de la misma caja van a barras distintas, se generan
 * subpedidos separados para que cada barra vea solo lo que le corresponde.
 * @param {Array<{productoId: string, cantidad: number}>} items
 * @param {{productos: Array, categorias: Array, cajas: Array}} catalogo
 * @returns {Array<{cajaId: string, barraId: string, barraIds: string[],
 *   categoriaIds: string[], items: Array, monto: number,
 *   totales: {porCategoria: Object, total: number}, estado: string}>}
 */
export function dividirEnSubpedidos(items, { productos, categorias, cajas }) {
  if (!items?.length) return [];

  const resueltos = items.map((item) => resolverItem(item, productos));
  const porCajaYBarra = new Map();

  for (const item of resueltos) {
    const categoria = buscarCategoria(categorias, item.categoriaId);
    const caja = buscarCaja(cajas, categoria.cajaId);
    const barraId = barraParaCategoria(categoria, caja);
    const clave = `${caja.id}::${barraId || ""}`;

    if (!porCajaYBarra.has(clave)) {
      porCajaYBarra.set(clave, {
        cajaId: caja.id,
        barraId,
        barraIds: barrasDisponibles(caja),
        categoriaIds: [],
        items: [],
      });
    }

    const subpedido = porCajaYBarra.get(clave);
    subpedido.items.push(item);
    if (!subpedido.categoriaIds.includes(item.categoriaId)) {
      subpedido.categoriaIds.push(item.categoriaId);
    }
  }

  const ordenCajas = (cajas || []).map((caja) => caja.id);
  const resultado = [...porCajaYBarra.values()]
    .sort((a, b) => {
      const porCaja = ordenCajas.indexOf(a.cajaId) - ordenCajas.indexOf(b.cajaId);
      if (porCaja !== 0) return porCaja;
      return String(a.barraId || "").localeCompare(String(b.barraId || ""));
    })
    .map((subpedido) => {
      const totales = calcularTotales(subpedido.items);
      return {
        cajaId: subpedido.cajaId,
        barraId: subpedido.barraId,
        barraIds: subpedido.barraIds,
        categoriaIds: subpedido.categoriaIds,
        items: subpedido.items,
        monto: totales.total,
        totales,
        estado: "pendiente-cobro",
      };
    });

  return resultado;
}

/** Montos por categoría y total de todo el pedido. */
export function resumenPedido(items, { productos } = {}) {
  const resueltos = items.map((item) => resolverItem(item, productos));
  return calcularTotales(resueltos);
}
