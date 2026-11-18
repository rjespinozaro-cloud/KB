/**
 * Enrutamiento por categoría.
 *
 * Cada categoría pertenece a una caja y cada caja tiene un grupo de barra
 * destino. Los ítems de un pedido se agrupan por caja: si dos categorías van
 * a la misma caja, forman un solo subpedido.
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
 * Divide un carrito en subpedidos, uno por caja.
 * @param {Array<{productoId: string, cantidad: number}>} items
 * @param {{productos: Array, categorias: Array, cajas: Array}} catalogo
 * @returns {Array<{cajaId: string, grupoId: string, categoriaIds: string[],
 *   items: Array, monto: number, totales: {porCategoria: Object, total: number},
 *   estado: string}>}
 */
export function dividirEnSubpedidos(items, { productos, categorias, cajas }) {
  if (!items?.length) return [];

  const resueltos = items.map((item) => resolverItem(item, productos));
  const grupos = new Map();

  for (const item of resueltos) {
    const categoria = buscarCategoria(categorias, item.categoriaId);
    const caja = buscarCaja(cajas, categoria.cajaId);

    if (!grupos.has(caja.id)) {
      grupos.set(caja.id, {
        cajaId: caja.id,
        grupoId: caja.grupoId || null,
        categoriaIds: [],
        items: [],
      });
    }

    const grupo = grupos.get(caja.id);
    grupo.items.push(item);
    if (!grupo.categoriaIds.includes(item.categoriaId)) {
      grupo.categoriaIds.push(item.categoriaId);
    }
    if (!grupo.grupoId) {
      const grupoBarra = (cajas || []).find((c) => c.id === caja.id)?.grupoId;
      grupo.grupoId = grupoBarra || null;
    }
  }

  const ordenCajas = (cajas || []).map((caja) => caja.id);
  const resultado = [...grupos.values()]
    .sort((a, b) => ordenCajas.indexOf(a.cajaId) - ordenCajas.indexOf(b.cajaId))
    .map((grupo) => {
      const totales = calcularTotales(grupo.items);
      return {
        cajaId: grupo.cajaId,
        grupoId: grupo.grupoId,
        categoriaIds: grupo.categoriaIds,
        items: grupo.items,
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
