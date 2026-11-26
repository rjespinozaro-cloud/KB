/**
 * Pantalla del mozo (diseno.md §7.3) — Fase 3.
 *
 * Mobile-first, pensada para una mano:
 * 1. Elige una mesa de sus sectores programados.
 * 2. Arma el pedido con buscador, más pedidos y categorías.
 * 3. Revisa el resumen por categoría, elige POS o efectivo y confirma.
 * 4. Consulta todos los pedidos de su sector y edita solo si la regla lo permite.
 *
 * Las reglas de montos, enrutamiento, edición y ranking viven en /js/reglas.
 * Aquí solo se pinta y se aplica el plan que devuelven esas reglas.
 */

import {
  aviso,
  cabeceraApp,
  escaparHtml,
  etiquetaEstado,
  franjaDemostracion,
} from "../core/componentes.js";
import { icono } from "../core/iconos.js";
import {
  alCambiarDatos,
  nuevoId,
  obtener,
  transaccion,
} from "../core/datos.js";
import { usuarioActual } from "../core/sesion.js";
import { contextoOperacion } from "../core/operacion.js";
import {
  capitalizar,
  formatearFecha,
  formatearFechaDia,
  formatearFechaSinDia,
  formatearHora,
  formatearMoneda,
} from "../core/formatos.js";
import {
  estadoVisualMesa,
  estaCobrado,
  resumirEstadoPedido,
} from "../reglas/estados.js";
import { dividirEnSubpedidos, resumenPedido } from "../reglas/enrutamiento.js";
import { planificarEdicion, puedeEditarPedido } from "../reglas/edicion.js";
import { rankingMes, rankingSemana } from "../reglas/ranking.js";
import { sectoresDeMozo } from "../reglas/programacion.js";
import { timestampEnFecha } from "../reglas/fechas.js";

const VISTAS = [
  { id: "mesas", texto: "Mesas", icono: "capas" },
  { id: "catalogo", texto: "Carta", icono: "menu" },
  { id: "pedidos", texto: "Pedidos", icono: "reloj" },
];

const METODOS = [
  {
    id: "efectivo",
    nombre: "Efectivo",
    detalle: "Cobras a cada categoría y entregas el efectivo en su caja.",
  },
  {
    id: "POS",
    nombre: "POS",
    detalle: "Cobras con POS y llevas el voucher a la caja correspondiente.",
  },
];

/* ---------------- Utilidades ---------------- */

function normalizar(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function operacion() {
  return contextoOperacion();
}

function catalogo() {
  return {
    productos: obtener("productos"),
    categorias: obtener("categorias"),
    cajas: obtener("cajas"),
  };
}

function productoPorId(id) {
  return obtener("productos").find((producto) => producto.id === id) || null;
}

function categoriaPorId(id) {
  return obtener("categorias").find((categoria) => categoria.id === id) || null;
}

function cajaPorId(id) {
  return obtener("cajas").find((caja) => caja.id === id) || null;
}

function sectorPorId(id) {
  return obtener("sectores").find((sector) => sector.id === id) || null;
}

function mesaPorId(id) {
  return obtener("mesas").find((mesa) => mesa.id === id) || null;
}

function subpedidosDe(pedidoId) {
  return obtener("subpedidos").filter(
    (subpedido) => subpedido.pedidoId === pedidoId,
  );
}

function estadoDePedido(pedido) {
  const subpedidos = subpedidosDe(pedido.id);
  if (!subpedidos.length) return pedido.estado;
  return resumirEstadoPedido(subpedidos);
}

function pedidoActivo(pedido) {
  return !["entregado", "cancelado"].includes(estadoDePedido(pedido));
}

function sectoresAsignados(usuario, fecha) {
  if (!usuario) return [];
  const ids = sectoresDeMozo(usuario, {
    programacion: obtener("programacion"),
    fecha,
  });
  return obtener("sectores")
    .filter((sector) => ids.includes(sector.id))
    .sort((a, b) => (a.orden || 0) - (b.orden || 0));
}

function pedidosDelSector(sectorIds) {
  return obtener("pedidos").filter((pedido) =>
    sectorIds.includes(pedido.sectorId),
  );
}

function itemsCarrito(estado) {
  return [...estado.carrito.entries()].map(([productoId, cantidad]) => ({
    productoId,
    cantidad,
  }));
}

function totalCarrito(estado) {
  return resumenPedido(itemsCarrito(estado), {
    productos: obtener("productos"),
  });
}

function cantidadCarrito(estado) {
  return [...estado.carrito.values()].reduce((suma, valor) => suma + valor, 0);
}

function metodoPorId(id) {
  return METODOS.find((metodo) => metodo.id === id) || METODOS[0];
}

/* ---------------- Marcado: mesas ---------------- */

function ocupacionPorMesa() {
  const mapa = new Map();
  const pedidos = obtener("pedidos").map((pedido) => ({
    mesaId: pedido.mesaId,
    estado: estadoDePedido(pedido),
  }));
  for (const mesa of obtener("mesas")) {
    mapa.set(mesa.id, estadoVisualMesa(mesa, pedidos));
  }
  return mapa;
}

const TEXTO_ESTADO_MESA = {
  libre: "Libre",
  ocupada: "Ocupada",
  entregar: "Entregar",
};

function tarjetaMesa(mesa, visual, indice = 0) {
  const { estado, pedidosActivos } = visual || {
    estado: "libre",
    pedidosActivos: 0,
  };

  return `
    <button type="button" class="kb-mesa kb-reveal"
            data-estado="${estado}" style="--i:${indice}"
            data-accion="elegir-mesa" data-mesa-id="${escaparHtml(mesa.id)}"
            aria-label="Mesa ${mesa.numero}, ${TEXTO_ESTADO_MESA[estado]}${
              pedidosActivos ? `, ${pedidosActivos} pedidos activos` : ""
            }">
      <span class="kb-mesa__num">${mesa.numero}</span>
      <span class="kb-mesa__estado">${TEXTO_ESTADO_MESA[estado]}</span>
      ${
        pedidosActivos
          ? `<span class="kb-mesa__pedidos">${pedidosActivos}</span>`
          : ""
      }
    </button>`;
}

function borradorEnCurso(estado) {
  if (!estado.carrito.size && !estado.edicion) return "";
  const mesa = mesaPorId(estado.mesaId);
  const resumen = totalCarrito(estado);
  const texto = estado.edicion ? "Editando pedido" : "Pedido en curso";

  return `
    <div class="kb-mozo-borrador" role="status">
      <div>
        <span class="kb-mozo-borrador__etiqueta">${icono("borrador")} ${texto}</span>
        <p>
          <strong>Mesa ${mesa?.numero ?? "—"}</strong> ·
          ${estado.carrito.size} ${estado.carrito.size === 1 ? "producto" : "productos"} ·
          ${formatearMoneda(resumen.total)}
        </p>
      </div>
      <div class="kb-mozo-borrador__acciones">
        <button class="kb-btn kb-btn--primary kb-btn--sm" type="button" data-accion="seguir-borrador">
          Continuar
        </button>
        <button class="kb-btn kb-btn--ghost kb-btn--sm" type="button" data-accion="descartar-borrador">
          Descartar
        </button>
      </div>
    </div>`;
}

function vistaMesas(estado, usuario, op) {
  const sectores = sectoresAsignados(usuario, op.fecha);
  const ocupacion = ocupacionPorMesa();

  if (!sectores.length) {
    return `
      <div class="kb-mozo-vacio kb-card kb-card--tarjeta">
        <div class="kb-card__body pila">
          <span class="kb-mozo-vacio__icono">${icono("reloj")}</span>
          <h1 class="kb-title">Sin sectores asignados</h1>
          <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
          <p class="kb-sub">
            No hay programación para esta fecha.
            Pide al administrador que te asigne un sector.
          </p>
          <a class="kb-btn kb-btn--outline" href="#/ui">Ver catálogo de componentes</a>
        </div>
      </div>`;
  }

  const bloques = sectores
    .map((sector) => {
      const mesas = obtener("mesas")
        .filter((mesa) => mesa.sectorId === sector.id)
        .sort((a, b) => a.numero - b.numero);

      return `
        <section class="kb-mozo-sector" aria-labelledby="sector-${escaparHtml(sector.id)}">
          <div class="kb-mozo-sector__header">
            <h2 id="sector-${escaparHtml(sector.id)}">${escaparHtml(sector.nombre)}</h2>
            <span class="etiqueta">${mesas.length} mesas</span>
          </div>
          <div class="kb-mesas">
            ${mesas
              .map((mesa, indice) => tarjetaMesa(mesa, ocupacion.get(mesa.id), indice))
              .join("")}
          </div>
        </section>`;
    })
    .join("");

  return `
    <div class="kb-mozo-view-header">
      <div>
        <h1 class="kb-title">Mis mesas</h1>
        <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
        <p class="kb-sub">elige una mesa para abrir la carta.</p>
      </div>
      <span class="etiqueta etiqueta--pendiente">${icono("reloj")} ${sectores.length} ${sectores.length === 1 ? "sector" : "sectores"}</span>
    </div>

    ${borradorEnCurso(estado)}

    <div class="kb-mozo-legend kb-legend" aria-hidden="true">
      <span><i class="kb-dot" data-estado="libre"></i> Libre</span>
      <span><i class="kb-dot" data-estado="ocupada"></i> Ocupada</span>
      <span><i class="kb-dot" data-estado="entregar"></i> Entregar</span>
    </div>

    ${bloques}`;
}

/* ---------------- Marcado: catálogo ---------------- */

function calcularRanking(periodo, op) {
  const opciones = {
    fecha: op.fecha,
    pedidos: obtener("pedidos"),
    subpedidos: obtener("subpedidos"),
    productos: obtener("productos"),
    limite: 5,
  };
  return periodo === "mes"
    ? rankingMes(opciones)
    : rankingSemana(opciones);
}

function listaProductos(estado) {
  const categoria = estado.categoriaId;
  const busqueda = normalizar(estado.busqueda);

  return obtener("productos")
    .filter((producto) => producto.activo)
    .filter((producto) => categoria === "todas" || producto.categoriaId === categoria)
    .filter((producto) => !busqueda || normalizar(producto.nombre).includes(busqueda))
    .sort((a, b) => {
      const ordenA = categoriaPorId(a.categoriaId)?.orden || 0;
      const ordenB = categoriaPorId(b.categoriaId)?.orden || 0;
      return ordenA - ordenB || a.nombre.localeCompare(b.nombre, "es");
    });
}

function productosHtml(estado) {
  const productos = listaProductos(estado);

  if (!productos.length) {
    return `
      <div class="mozo__vacio-lista">
        ${icono("buscar")}
        <p>No encontramos productos con ese filtro.</p>
        <button class="kb-btn kb-btn--outline kb-btn--sm kb-btn--legacy" type="button" data-accion="limpiar-busqueda">
          Limpiar búsqueda
        </button>
      </div>`;
  }

  return productos
    .map((producto, indice) => {
      const cantidad = estado.carrito.get(producto.id) || 0;
      const categoria = categoriaPorId(producto.categoriaId);

      return `
        <article class="producto kb-card kb-reveal ${cantidad ? "producto--en-carrito" : ""}" style="--i:${indice}">
          <div class="producto__datos">
            <h3>${escaparHtml(producto.nombre)}</h3>
            <p>
              <span>${escaparHtml(categoria?.nombre || producto.categoriaId)}</span>
              <strong>${formatearMoneda(producto.precio)}</strong>
            </p>
          </div>
          <div class="producto__acciones">
            ${
              cantidad
                ? `<button class="producto__control" type="button"
                         data-quitar="${escaparHtml(producto.id)}"
                         aria-label="Quitar un ${escaparHtml(producto.nombre)}">
                     ${icono("menos")}
                   </button>
                   <span class="producto__cantidad" aria-live="polite">${cantidad}</span>`
                : ""
            }
            <button class="producto__control producto__control--agregar" type="button"
                    data-agregar="${escaparHtml(producto.id)}"
                    aria-label="Agregar ${escaparHtml(producto.nombre)}">
              ${icono("mas")}
            </button>
          </div>
        </article>`;
    })
    .join("");
}

function rankingHtml(estado, op) {
  const ranking = calcularRanking(estado.periodoRanking, op);

  if (!ranking.length) {
    return `<p class="mozo__nota">Todavía no hay ventas registradas en este periodo.</p>`;
  }

  return `
    <ol class="ranking">
      ${ranking
        .map((item, indice) => {
          const producto = productoPorId(item.productoId);
          const activo = Boolean(producto?.activo);
          return `
            <li>
              <button class="ranking__item" type="button"
                      data-agregar="${escaparHtml(item.productoId)}"
                      ${activo ? "" : "disabled"}
                      aria-label="Agregar ${escaparHtml(item.nombre)} al pedido">
                <span class="ranking__puesto">${indice + 1}</span>
                <span class="ranking__datos">
                  <strong>${escaparHtml(item.nombre)}</strong>
                  <small>${item.cantidad} ${item.cantidad === 1 ? "vendido" : "vendidos"}</small>
                </span>
                <span class="ranking__precio">${formatearMoneda(producto?.precio || 0)}</span>
                ${icono("mas", "ranking__mas")}
              </button>
            </li>`;
        })
        .join("")}
    </ol>`;
}

function vistaCatalogo(estado, usuario, op) {
  const mesa = mesaPorId(estado.mesaId);
  const sector = sectorPorId(estado.sectorId);

  if (!mesa) {
    return `
      <div class="kb-mozo-vacio kb-card kb-card--tarjeta">
        <div class="kb-card__body pila">
          <span class="kb-mozo-vacio__icono">${icono("capas")}</span>
          <h1 class="kb-title">Elige una mesa</h1>
          <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
          <p class="kb-sub">Primero selecciona la mesa que estás atendiendo.</p>
          <button class="kb-btn kb-btn--primary" type="button" data-vista="mesas">Ver mesas</button>
        </div>
      </div>`;
  }

  return `
    <div class="kb-mozo-contexto">
      <button class="kb-btn kb-btn--ghost kb-btn--sm" type="button"
              data-accion="${estado.edicion ? "cancelar-edicion" : "volver-mesas"}">
        ${icono("flecha-derecha", "icono-volver")}
        ${estado.edicion ? "Cancelar edición" : "Cambiar mesa"}
      </button>
      <div class="kb-mozo-contexto__datos">
        <p class="kb-mozo-contexto__sobrelinea">${estado.edicion ? "Editando pedido" : "Nuevo pedido"}</p>
        <h1 class="kb-title">Mesa ${mesa.numero}</h1>
        <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
        <p class="kb-sub">${escaparHtml(sector?.nombre || "Sector")}</p>
      </div>
      ${estado.edicion ? `<span class="etiqueta etiqueta--pendiente">${icono("editar")} Edición</span>` : ""}
    </div>

    <section class="kb-mozo-bloque kb-card" aria-labelledby="titulo-mas-pedidos">
      <div class="kb-mozo-bloque__header">
        <h2 id="titulo-mas-pedidos">Más pedidos</h2>
        <div class="kb-chips" role="radiogroup" aria-label="Periodo del ranking">
          <label class="kb-chipcheck">
            <input type="radio" name="periodo-ranking" value="semana" data-periodo="semana"
                   ${estado.periodoRanking === "semana" ? "checked" : ""}>
            <span>Semana</span>
          </label>
          <label class="kb-chipcheck">
            <input type="radio" name="periodo-ranking" value="mes" data-periodo="mes"
                   ${estado.periodoRanking === "mes" ? "checked" : ""}>
            <span>Mes</span>
          </label>
        </div>
      </div>
      ${rankingHtml(estado, op)}
    </section>

    <div class="kb-toolbar">
      <label class="kb-search" for="mozo-busqueda">
        ${icono("buscar")}
        <span class="solo-lectores">Buscar producto</span>
        <input class="kb-input" type="search" id="mozo-busqueda" placeholder="Buscar en la carta"
               value="${escaparHtml(estado.busqueda)}" autocomplete="off">
      </label>
    </div>

    <div class="kb-chips" role="radiogroup" aria-label="Filtrar por categoría">
      <label class="kb-chipcheck">
        <input type="radio" name="categoria-mozo" value="todas" data-categoria="todas"
               ${estado.categoriaId === "todas" ? "checked" : ""}>
        <span>Todas</span>
      </label>
      ${obtener("categorias")
        .slice()
        .sort((a, b) => (a.orden || 0) - (b.orden || 0))
        .map(
          (categoria) => `
          <label class="kb-chipcheck">
            <input type="radio" name="categoria-mozo" value="${escaparHtml(categoria.id)}" data-categoria="${escaparHtml(categoria.id)}"
                   ${estado.categoriaId === categoria.id ? "checked" : ""}>
            <span>${escaparHtml(categoria.nombre)}</span>
          </label>`,
        )
        .join("")}
    </div>

    <div class="kb-mozo-lista" id="mozo-productos">
      ${productosHtml(estado)}
    </div>`;
}

/* ---------------- Marcado: pedidos del sector ---------------- */

function pedidoHtml(pedido, usuario, op, indice = 0) {
  const mesa = mesaPorId(pedido.mesaId);
  const sector = sectorPorId(pedido.sectorId);
  const subpedidos = subpedidosDe(pedido.id);
  const estadoPedido = estadoDePedido(pedido);
  const activo = !["entregado", "cancelado"].includes(estadoPedido);
  const totales =
    pedido.totales?.total != null
      ? pedido.totales
      : resumenPedido(
          subpedidos.flatMap((subpedido) => subpedido.items),
          { productos: obtener("productos") },
        );

  const permiso =
    subpedidos.length && activo
      ? puedeEditarPedido({
          pedido: { ...pedido, estado: estadoPedido },
          subpedidos,
          usuario,
          programacion: obtener("programacion"),
          fecha: op.fecha,
        })
      : { permitida: false, motivo: "El pedido no tiene ítems." };

  const items = subpedidos
    .filter((subpedido) => subpedido.estado !== "cancelado")
    .flatMap((subpedido) => subpedido.items || []);
  const cantidadItems = items.reduce(
    (suma, item) => suma + Number(item.cantidad || 0),
    0,
  );
  const categorias = Object.entries(totales.porCategoria || {});

  return `
    <article class="kb-pedido-mozo kb-card kb-reveal ${activo ? "" : "kb-pedido-mozo--cerrado"}" style="--i:${indice}">
      <div class="kb-pedido-mozo__header">
        <div>
          <h2>Mesa ${mesa?.numero ?? "—"}</h2>
          <p class="texto-muted">
            ${escaparHtml(sector?.nombre || "Sector")} · ${formatearHora(pedido.creadoEn)}
          </p>
        </div>
        ${etiquetaEstado(estadoPedido)}
      </div>

      <div class="kb-pedido-mozo__categorias">
        ${categorias
          .map(
            ([categoriaId, monto]) => `
            <span>
              ${escaparHtml(categoriaPorId(categoriaId)?.nombre || categoriaId)}
              <strong>${formatearMoneda(monto)}</strong>
            </span>`,
          )
          .join("")}
      </div>

      <p class="kb-pedido-mozo__meta">
        ${icono("reloj")} ${formatearFecha(pedido.creadoEn, { corta: true })}
        · ${cantidadItems} ${cantidadItems === 1 ? "ítem" : "ítems"}
        · ${escaparHtml(metodoPorId(pedido.metodoPago).nombre)}
      </p>

      <div class="kb-pedido-mozo__footer">
        <div class="kb-pedido-mozo__total">
          <span>Total</span>
          <strong>${formatearMoneda(totales.total)}</strong>
        </div>
        ${
          permiso.permitida
            ? `<button class="kb-btn kb-btn--outline kb-btn--sm" type="button"
                       data-accion="editar-pedido" data-pedido-id="${escaparHtml(pedido.id)}">
                 ${icono("editar")} Editar
               </button>`
            : activo && subpedidos.length
              ? `<span class="kb-pedido-mozo__bloqueo" title="${escaparHtml(permiso.motivo)}">
                   ${icono("candado")} Edición bloqueada
                 </span>`
              : ""
        }
      </div>
    </article>`;
}

function vistaPedidos(estado, usuario, op) {
  const sectores = sectoresAsignados(usuario, op.fecha);
  const pedidos = pedidosDelSector(sectores.map((sector) => sector.id))
    .filter(
      (pedido) =>
        estado.filtroPedidos === "todos" || pedidoActivo(pedido),
    )
    .sort(
      (a, b) =>
        new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime(),
    );

  return `
    <div class="kb-mozo-view-header">
      <div>
        <h1 class="kb-title">Pedidos de mi sector</h1>
        <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
        <p class="kb-sub">
          Todos los pedidos de ${sectores.map((sector) => sector.nombre).join(", ") || "tu sector"}.
        </p>
      </div>
      <div class="segmentado" role="group" aria-label="Filtrar pedidos">
        <button type="button" class="segmentado__opcion" data-filtro-pedidos="activos"
                aria-pressed="${estado.filtroPedidos === "activos"}">Activos</button>
        <button type="button" class="segmentado__opcion" data-filtro-pedidos="todos"
                aria-pressed="${estado.filtroPedidos === "todos"}">Todos</button>
      </div>
    </div>

    ${
      pedidos.length
        ? `<div class="kb-pedidos-mozo">${pedidos
            .map((pedido, indice) => pedidoHtml(pedido, usuario, op, indice))
            .join("")}</div>`
        : `<div class="kb-mozo-vacio kb-card kb-card--tarjeta">
             <div class="kb-card__body pila">
               <span class="kb-mozo-vacio__icono">${icono("reloj")}</span>
               <h1 class="kb-title">No hay pedidos ${estado.filtroPedidos === "activos" ? "activos" : ""}</h1>
               <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
               <p class="kb-sub">Cuando caja o barra avancen un pedido, lo verás aquí al instante.</p>
               <button class="kb-btn kb-btn--primary" type="button" data-vista="mesas">Ir a mis mesas</button>
             </div>
           </div>`
    }`;
}

/* ---------------- Carrito y modales ---------------- */

function barraCarrito(estado) {
  if (estado.vista !== "catalogo" || !estado.carrito.size) return "";
  const resumen = totalCarrito(estado);
  const cantidad = cantidadCarrito(estado);

  return `
    <div class="kb-carrito" role="region" aria-label="Carrito del pedido">
      <div class="kb-carrito__datos">
        <span>${cantidad} ${cantidad === 1 ? "ítem" : "ítems"} en el pedido</span>
        <strong>${formatearMoneda(resumen.total)}</strong>
      </div>
      <button class="kb-btn kb-btn--primary" type="button" data-accion="abrir-cobro">
        Ver cobro ${icono("flecha-derecha")}
      </button>
    </div>`;
}

function resumenMontosHtml(resumen) {
  const categorias = Object.entries(resumen.porCategoria || {});
  return `
    <ul class="kb-resumen-montos">
      ${
        categorias.length
          ? categorias
              .map(
                ([categoriaId, monto]) => `
                <li>
                  <span>${escaparHtml(categoriaPorId(categoriaId)?.nombre || categoriaId)}</span>
                  <strong>${formatearMoneda(monto)}</strong>
                </li>`,
              )
              .join("")
          : `<li><span>Sin productos</span><strong>${formatearMoneda(0)}</strong></li>`
      }
    </ul>
    <div class="kb-total-grande">
      <span>Total</span>
      <strong>${formatearMoneda(resumen.total)}</strong>
    </div>`;
}

function metodoBloqueado(estado) {
  if (!estado.edicion) return false;
  return subpedidosDe(estado.edicion.pedidoId)
    .filter((subpedido) => subpedido.estado !== "cancelado")
    .some(
      (subpedido) =>
        Boolean(subpedido.cobroId) || estaCobrado(subpedido.estado),
    );
}

function modalCobro(estado) {
  const mesa = mesaPorId(estado.mesaId);
  const resumen = totalCarrito(estado);
  const bloqueado = metodoBloqueado(estado);

  return `
    <div class="modal modal--hoja" id="mozo-modal" ${estado.modal ? "" : "hidden"}>
      <div class="modal__dialogo" role="dialog" aria-modal="true" aria-labelledby="mozo-modal-titulo">
        <div class="modal__cabecera">
          <div>
            <p class="kb-mozo__sobrelinea">Mesa ${mesa?.numero ?? "—"}</p>
            <h2 id="mozo-modal-titulo">Resumen de cobro</h2>
          </div>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" type="button" data-cerrar-modal
                  aria-label="Cerrar resumen">${icono("equis")}</button>
        </div>

        <div class="modal__cuerpo kb-mozo-modal__cuerpo">
          ${resumenMontosHtml(resumen)}

          <fieldset class="kb-mozo-pago">
            <legend>¿Cómo paga el cliente?</legend>
            <div class="kb-mozo-pago__opciones">
              ${METODOS.map(
                (opcion) => `
                <button class="kb-mozo-pago__opcion" type="button" data-metodo="${opcion.id}"
                        aria-pressed="${estado.metodoPago === opcion.id}"
                        ${bloqueado && estado.metodoPago !== opcion.id ? "disabled" : ""}>
                  <span class="kb-mozo-pago__header">
                    ${icono(opcion.id === "POS" ? "tarjeta" : "moneda")}
                    <strong>${opcion.nombre}</strong>
                    ${icono("check", "kb-mozo-pago__check")}
                  </span>
                  <small>${opcion.detalle}</small>
                </button>`,
              ).join("")}
            </div>
            ${
              bloqueado
                ? `<p class="kb-mozo__nota">Este pedido ya fue cobrado. El método de pago queda fijo y los cambios se envían como ajuste a caja.</p>`
                : ""
            }
          </fieldset>
        </div>

        <div class="modal__pie">
          <button class="kb-btn kb-btn--outline" type="button" data-cerrar-modal>
            Seguir agregando
          </button>
          <button class="kb-btn kb-btn--primary" type="button" data-accion="revisar-pedido">
            Revisar pedido ${icono("flecha-derecha")}
          </button>
        </div>
      </div>
    </div>`;
}

function planPreview(estado) {
  if (!estado.edicion) return null;
  const pedido = obtener("pedidos").find(
    (item) => item.id === estado.edicion.pedidoId,
  );
  if (!pedido) return { ok: false, motivo: "El pedido ya no existe." };

  return planificarEdicion({
    pedido,
    subpedidos: subpedidosDe(pedido.id),
    items: itemsCarrito(estado),
    usuario: usuarioActual(),
    catalogo: catalogo(),
    programacion: obtener("programacion"),
    fecha: operacion().fecha,
  });
}

function textoAjustes(plan) {
  if (!plan?.ajustes?.length) return "";
  const detalle = plan.ajustes
    .map((ajuste) => {
      const caja = cajaPorId(ajuste.cajaId);
      const accion = ajuste.sentido === "cobrar" ? "cobrar" : "devolver";
      return `${caja?.nombre || ajuste.cajaId}: ${accion} ${formatearMoneda(Math.abs(ajuste.diferencia))}`;
    })
    .join(" · ");

  return `
    <div class="aviso-ajuste" role="status">
      ${icono("moneda")}
      <p>
        Al guardar se ${plan.ajustes.length === 1 ? "generará 1 ajuste pendiente" : `generarán ${plan.ajustes.length} ajustes pendientes`}
        para caja. ${escaparHtml(detalle)}.
      </p>
    </div>`;
}

function modalConfirmar(estado) {
  const mesa = mesaPorId(estado.mesaId);
  const items = itemsCarrito(estado);
  const resumen = totalCarrito(estado);
  const subpedidos = items.length
    ? dividirEnSubpedidos(items, catalogo())
    : [];
  const plan = planPreview(estado);
  const bloqueado = plan && !plan.ok;
  const metodo = metodoPorId(estado.metodoPago);

  return `
    <div class="modal modal--hoja" id="mozo-modal" ${estado.modal ? "" : "hidden"}>
      <div class="modal__dialogo" role="dialog" aria-modal="true" aria-labelledby="mozo-modal-titulo">
        <div class="modal__cabecera">
          <div>
            <p class="kb-mozo__sobrelinea">Mesa ${mesa?.numero ?? "—"} · ${escaparHtml(metodo.nombre)}</p>
            <h2 id="mozo-modal-titulo">${estado.edicion ? "Guardar cambios" : "Confirmar pedido"}</h2>
          </div>
          <button class="kb-btn kb-btn--icon kb-btn--ghost" type="button" data-cerrar-modal
                  aria-label="Cerrar confirmación">${icono("equis")}</button>
        </div>

        <div class="modal__cuerpo kb-mozo-modal__cuerpo">
          ${resumenMontosHtml(resumen)}

          <div class="kb-mozo-division">
            <p class="kb-mozo-division__title">Se envía a</p>
            <ul>
              ${subpedidos
                .map(
                  (subpedido) => `
                  <li>
                    <span>${escaparHtml(cajaPorId(subpedido.cajaId)?.nombre || subpedido.cajaId)}</span>
                    <strong>${formatearMoneda(subpedido.monto)}</strong>
                  </li>`,
                )
                .join("")}
            </ul>
          </div>

          ${bloqueado ? `<div class="kb-aviso-ajuste kb-aviso-ajuste--error">${icono("alerta")}<p>${escaparHtml(plan.motivo)}</p></div>` : textoAjustes(plan)}

          <p class="kb-mozo__nota">
            ${icono("info")}
            El pedido llega a caja primero. Barra lo recibe cuando el cobro esté confirmado.
          </p>
        </div>

        <div class="modal__pie">
          <button class="kb-btn kb-btn--outline" type="button" data-accion="volver-editar">
            ${icono("editar")} Editar
          </button>
          <button class="kb-btn kb-btn--primary" type="button" data-accion="guardar"
                  data-foco-inicial ${bloqueado ? "disabled" : ""}>
            ${icono("check")} Volver a mi pantalla
          </button>
        </div>
      </div>
    </div>`;
}

function modalActual(estado) {
  if (!estado.modal) return "";
  return estado.modal === "confirmar" ? modalConfirmar(estado) : modalCobro(estado);
}

/* ---------------- Pantalla completa ---------------- */

export function render() {
  return `
    ${cabeceraApp("Mozo", usuarioActual())}
    <div class="app app--mozo kb-app">
      <main class="contenido mozo" id="contenido">
        <div id="mozo-raiz"></div>
      </main>
    </div>`;
}

export function montar(raiz) {
  const usuario = usuarioActual();
  const contenedor = raiz.querySelector("#mozo-raiz");
  const main = raiz.querySelector(".mozo");

  if (!usuario || !contenedor) return undefined;

  const estado = {
    vista: "mesas",
    mesaId: null,
    sectorId: null,
    carrito: new Map(),
    busqueda: "",
    categoriaId: "todas",
    periodoRanking: "semana",
    metodoPago: "efectivo",
    edicion: null,
    modal: null,
    filtroPedidos: "activos",
    guardando: false,
  };

  let op = operacion();
  let sectores = sectoresAsignados(usuario, op.fecha);
  if (sectores.length === 1) estado.sectorId = sectores[0].id;

  function cerrarModalPropio() {
    estado.modal = null;
    document.body.style.overflow = "";
    pintar();
  }

  function actualizarFranjaDemo() {
    const cabecera = raiz.querySelector(".cabecera-app");
    const actual = raiz.querySelector(".kb-demo");
    if (!cabecera) return;

    const franja = franjaDemostracion();
    if (!franja) {
      actual?.remove();
      return;
    }
    if (actual) actual.outerHTML = franja;
    else cabecera.insertAdjacentHTML("afterend", franja);
  }

  function pintar() {
    // La fecha simulada puede cambiar desde el panel del administrador.
    op = operacion();
    sectores = sectoresAsignados(usuario, op.fecha);
    const vista =
      estado.vista === "catalogo"
        ? vistaCatalogo(estado, usuario, op)
        : estado.vista === "pedidos"
          ? vistaPedidos(estado, usuario, op)
          : vistaMesas(estado, usuario, op);

    const activos = pedidosDelSector(sectores.map((sector) => sector.id)).filter(
      pedidoActivo,
    ).length;

    contenedor.innerHTML = `
      <nav class="kb-mozo-tabs kb-tabs" aria-label="Secciones del mozo">
        ${VISTAS.map(
          (vistaItem) => `
          <button type="button" class="kb-mozo-tab kb-tab" data-vista="${vistaItem.id}"
                  aria-selected="${estado.vista === vistaItem.id}"
                  aria-pressed="${estado.vista === vistaItem.id}">
            ${icono(vistaItem.icono)}
            <span>${vistaItem.texto}</span>
            ${
              vistaItem.id === "pedidos" && activos
                ? `<span class="kb-mozo-tab__badge kb-tab__count">${activos}</span>`
                : ""
            }
            ${
              vistaItem.id === "catalogo" && estado.carrito.size
                ? `<span class="kb-mozo-tab__badge kb-tab__count">${cantidadCarrito(estado)}</span>`
                : ""
            }
          </button>`,
        ).join("")}
      </nav>

      <div class="kb-mozo-view" id="mozo-vista">${vista}</div>
      ${barraCarrito(estado)}
      ${modalActual(estado)}`;

    main.classList.toggle(
      "kb-mozo--con-carrito",
      estado.vista === "catalogo" && estado.carrito.size > 0,
    );

    actualizarFranjaDemo();

    if (estado.modal) {
      const modal = contenedor.querySelector(".modal");
      if (modal) {
        modal.hidden = false;
        document.body.style.overflow = "hidden";
        modal.querySelector("[data-foco-inicial]")?.focus();
      }
    } else {
      document.body.style.overflow = "";
    }
  }

  function limpiarBorrador() {
    estado.carrito = new Map();
    estado.edicion = null;
    estado.mesaId = null;
    estado.sectorId = sectores.length === 1 ? sectores[0].id : null;
    estado.metodoPago = "efectivo";
    estado.modal = null;
    estado.busqueda = "";
    estado.categoriaId = "todas";
  }

  function agregar(productoId) {
    const producto = productoPorId(productoId);
    if (!producto?.activo) return;
    estado.carrito.set(productoId, (estado.carrito.get(productoId) || 0) + 1);
    pintar();
  }

  function quitar(productoId) {
    const cantidad = estado.carrito.get(productoId) || 0;
    if (cantidad <= 1) estado.carrito.delete(productoId);
    else estado.carrito.set(productoId, cantidad - 1);
    pintar();
  }

  let eligiendoMesa = false;

  function elegirMesa(mesaId) {
    // Prevenir race condition por clicks rápidos
    if (eligiendoMesa) return;
    eligiendoMesa = true;
    try {
      const mesa = mesaPorId(mesaId);
      if (!mesa) return;

      const enCurso = estado.carrito.size > 0 || estado.edicion;
      if (enCurso && estado.mesaId && estado.mesaId !== mesaId) {
        aviso(
          "Termina o descarta el pedido en curso antes de cambiar de mesa.",
          { tipo: "error" },
        );
        return;
      }

      if (!enCurso) limpiarBorrador();
      estado.mesaId = mesa.id;
      estado.sectorId = mesa.sectorId;
      estado.vista = "catalogo";
      estado.modal = null;
      pintar();
    } finally {
      // Pequeño delay para permitir que el UI responda antes de permitir otro click
      setTimeout(() => { eligiendoMesa = false; }, 150);
    }
  }

  function cargarEdicion(pedidoId) {
    const pedido = obtener("pedidos").find((item) => item.id === pedidoId);
    if (!pedido) return;

    const subpedidos = subpedidosDe(pedido.id);
    const permiso = puedeEditarPedido({
      pedido: { ...pedido, estado: estadoDePedido(pedido) },
      subpedidos,
      usuario,
      programacion: obtener("programacion"),
      fecha: op.fecha,
    });

    if (!permiso.permitida) {
      aviso(permiso.motivo, { tipo: "error" });
      return;
    }

    const carrito = new Map();
    for (const subpedido of subpedidos) {
      for (const item of subpedido.items || []) {
        carrito.set(
          item.productoId,
          (carrito.get(item.productoId) || 0) + Number(item.cantidad),
        );
      }
    }

    estado.carrito = carrito;
    estado.edicion = { pedidoId: pedido.id };
    estado.mesaId = pedido.mesaId;
    estado.sectorId = pedido.sectorId;
    estado.metodoPago = pedido.metodoPago || "efectivo";
    estado.vista = "catalogo";
    estado.modal = null;
    estado.busqueda = "";
    estado.categoriaId = "todas";
    aviso("Pedido cargado para editar.", { tipo: "info" });
    pintar();
  }

  function guardarPedido() {
    if (estado.guardando) return;
    const items = itemsCarrito(estado);
    if (!items.length) {
      aviso("Agrega al menos un producto antes de confirmar.", { tipo: "error" });
      return;
    }

    const ahora = timestampEnFecha(op.fecha);
    const metodoPago = estado.metodoPago;

    estado.guardando = true;
    try {
      if (estado.edicion) {
        const pedidoId = estado.edicion.pedidoId;
        let ajustesCreados = 0;

        transaccion((datos) => {
          const pedido = datos.pedidos.find((item) => item.id === pedidoId);
          if (!pedido) throw new Error("El pedido ya no existe.");

          const previos = datos.subpedidos.filter(
            (subpedido) => subpedido.pedidoId === pedidoId,
          );
          const plan = planificarEdicion({
            pedido,
            subpedidos: previos,
            items,
            usuario,
            catalogo: {
              productos: datos.productos,
              categorias: datos.categorias,
              cajas: datos.cajas,
            },
            programacion: datos.programacion,
            fecha: op.fecha,
          });

          if (!plan.ok) throw new Error(plan.motivo);

          const activos = new Map(
            previos
              .filter((subpedido) => subpedido.estado !== "cancelado")
              .map((subpedido) => [subpedido.cajaId, subpedido]),
          );

          for (const nuevo of plan.subpedidos) {
            const anterior = activos.get(nuevo.cajaId);
            if (anterior) {
              anterior.categoriaIds = nuevo.categoriaIds;
              anterior.barraId = nuevo.barraId;
              anterior.barraIds = nuevo.barraIds;
              anterior.items = nuevo.items;
              anterior.monto = nuevo.monto;
              anterior.actualizadoEn = ahora;
            } else {
              datos.subpedidos.push({
                ...nuevo,
                id: nuevoId("sub"),
                pedidoId,
                estado: "pendiente-cobro",
                creadoEn: ahora,
                actualizadoEn: ahora,
              });
            }
          }

          for (const anterior of previos) {
            if (anterior.estado === "cancelado") continue;
            const sigue = plan.subpedidos.some(
              (nuevo) => nuevo.cajaId === anterior.cajaId,
            );
            if (!sigue) {
              anterior.estado = "cancelado";
              anterior.actualizadoEn = ahora;
            }
          }

          const yaCobrado = previos.some(
            (subpedido) =>
              subpedido.estado !== "cancelado" &&
              (Boolean(subpedido.cobroId) || estaCobrado(subpedido.estado)),
          );

          pedido.totales = plan.totales;
          pedido.actualizadoEn = ahora;
          if (!yaCobrado) pedido.metodoPago = metodoPago;
          pedido.estado = resumirEstadoPedido(
            datos.subpedidos.filter(
              (subpedido) => subpedido.pedidoId === pedidoId,
            ),
          );

          for (const ajuste of plan.ajustes) {
            datos.ajustes.push({
              id: nuevoId("aj"),
              pedidoId,
              subpedidoId: ajuste.subpedidoId,
              cajaId: ajuste.cajaId,
              montoAnterior: ajuste.anterior,
              montoNuevo: ajuste.nuevo,
              diferencia: ajuste.diferencia,
              sentido: ajuste.sentido,
              metodoPago: pedido.metodoPago,
              estado: "pendiente",
              creadoPor: usuario.id,
              creadoEn: ahora,
              resueltoPor: null,
              resueltoEn: null,
            });
          }

          const mesa = datos.mesas.find((item) => item.id === pedido.mesaId);
          if (mesa) mesa.estado = "ocupada";
          ajustesCreados = plan.ajustes.length;
        });

        aviso(
          ajustesCreados
            ? `Cambios guardados. ${ajustesCreados} ${ajustesCreados === 1 ? "ajuste pendiente" : "ajustes pendientes"} para caja.`
            : "Cambios guardados.",
          { tipo: "exito" },
        );
      } else {
        const pedidoId = nuevoId("ped");
        const mesaId = estado.mesaId;
        const sectorId = estado.sectorId;

        transaccion((datos) => {
          const subpedidos = dividirEnSubpedidos(items, {
            productos: datos.productos,
            categorias: datos.categorias,
            cajas: datos.cajas,
          }).map((subpedido) => ({
            ...subpedido,
            id: nuevoId("sub"),
            pedidoId,
            estado: "pendiente-cobro",
            creadoEn: ahora,
            actualizadoEn: ahora,
          }));

          const totales = resumenPedido(items, { productos: datos.productos });

          datos.pedidos.push({
            id: pedidoId,
            mesaId,
            sectorId,
            mozoId: usuario.id,
            estado: resumirEstadoPedido(subpedidos),
            metodoPago,
            totales,
            creadoEn: ahora,
            actualizadoEn: ahora,
            nota: "",
          });
          datos.subpedidos.push(...subpedidos);

          const mesa = datos.mesas.find((item) => item.id === mesaId);
          if (mesa) mesa.estado = "ocupada";
        });

        aviso("Pedido enviado a caja.", { tipo: "exito" });
      }

      limpiarBorrador();
      estado.vista = "pedidos";
      estado.filtroPedidos = "activos";
      pintar();
    } catch (error) {
      console.error(error);
      aviso(error.message || "No se pudo guardar el pedido.", { tipo: "error" });
    } finally {
      estado.guardando = false;
    }
  }

  function manejarClick(evento) {
    if (evento.target.classList.contains("modal")) {
      cerrarModalPropio();
      return;
    }

    const cerrar = evento.target.closest("[data-cerrar-modal]");
    if (cerrar) {
      evento.preventDefault();
      cerrarModalPropio();
      return;
    }

    const agregarBoton = evento.target.closest("[data-agregar]");
    if (agregarBoton) {
      agregar(agregarBoton.dataset.agregar);
      return;
    }

    const quitarBoton = evento.target.closest("[data-quitar]");
    if (quitarBoton) {
      quitar(quitarBoton.dataset.quitar);
      return;
    }

    const vistaBoton = evento.target.closest("[data-vista]");
    if (vistaBoton) {
      const vista = vistaBoton.dataset.vista;
      if (vista === "catalogo" && !estado.mesaId) {
        estado.vista = "mesas";
        aviso("Elige una mesa para abrir la carta.", { tipo: "info" });
      } else {
        estado.vista = vista;
      }
      estado.modal = null;
      pintar();
      return;
    }

    const mesaBoton = evento.target.closest("[data-mesa-id]");
    if (mesaBoton) {
      elegirMesa(mesaBoton.dataset.mesaId);
      return;
    }

    const categoriaBoton = evento.target.closest("[data-categoria]");
    if (categoriaBoton) {
      estado.categoriaId = categoriaBoton.dataset.categoria;
      pintar();
      return;
    }

    const periodoBoton = evento.target.closest("[data-periodo]");
    if (periodoBoton) {
      estado.periodoRanking = periodoBoton.dataset.periodo;
      pintar();
      return;
    }

    const metodoBoton = evento.target.closest("[data-metodo]");
    if (metodoBoton && !metodoBoton.disabled) {
      estado.metodoPago = metodoBoton.dataset.metodo;
      pintar();
      return;
    }

    const filtroBoton = evento.target.closest("[data-filtro-pedidos]");
    if (filtroBoton) {
      estado.filtroPedidos = filtroBoton.dataset.filtroPedidos;
      pintar();
      return;
    }

    const boton = evento.target.closest("[data-accion]");
    if (!boton) return;

    switch (boton.dataset.accion) {
      case "elegir-mesa":
        elegirMesa(boton.dataset.mesaId);
        break;
      case "volver-mesas":
        estado.vista = "mesas";
        pintar();
        break;
      case "seguir-borrador":
        estado.vista = "catalogo";
        pintar();
        break;
      case "descartar-borrador":
        limpiarBorrador();
        estado.vista = "mesas";
        pintar();
        aviso("Borrador descartado.", { tipo: "info" });
        break;
      case "cancelar-edicion":
        limpiarBorrador();
        estado.vista = "mesas";
        pintar();
        aviso("Edición cancelada.", { tipo: "info" });
        break;
      case "limpiar-busqueda":
        estado.busqueda = "";
        estado.categoriaId = "todas";
        pintar();
        break;
      case "abrir-cobro":
        if (!estado.carrito.size) return;
        estado.modal = "cobro";
        pintar();
        break;
      case "revisar-pedido":
        if (!estado.carrito.size) return;
        estado.modal = "confirmar";
        pintar();
        break;
      case "volver-editar":
        estado.modal = null;
        pintar();
        break;
      case "guardar":
        guardarPedido();
        break;
      case "editar-pedido":
        cargarEdicion(boton.dataset.pedidoId);
        break;
      default:
        break;
    }
  }

  function manejarEntrada(evento) {
    if (evento.target.id !== "mozo-busqueda") return;
    estado.busqueda = evento.target.value;
    const lista = contenedor.querySelector("#mozo-productos");
    if (lista) lista.innerHTML = productosHtml(estado);
  }

  function manejarTecla(evento) {
    if (evento.key === "Escape" && estado.modal) {
      estado.modal = null;
      document.body.style.overflow = "";
    }
  }

  contenedor.addEventListener("click", manejarClick);
  contenedor.addEventListener("input", manejarEntrada);
  document.addEventListener("keydown", manejarTecla);

  const desuscribir = alCambiarDatos(() => {
    if (estado.guardando) return;
    // Si el pedido en edición cambió en otra pestaña, vuelve a pintar con los datos nuevos.
    pintar();
  });

  pintar();

  return () => {
    desuscribir();
    contenedor.removeEventListener("click", manejarClick);
    contenedor.removeEventListener("input", manejarEntrada);
    document.removeEventListener("keydown", manejarTecla);
    document.body.style.overflow = "";
  };
}
