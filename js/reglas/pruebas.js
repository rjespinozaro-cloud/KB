/**
 * Pruebas de las reglas de negocio (Fase 2).
 * Se ejecutan desde #/test (solo administrador) contra los datos sembrados
 * y algunos casos sintéticos. No modifican los datos de la aplicación.
 */

import { obtener } from "../core/datos.js";
import {
  avanzarEstado,
  estadoVisualMesa,
  resumirEstadoPedido,
  sePuedeCancelar,
  transicionValida,
} from "./estados.js";
import { calcularAjuste, calcularTotales } from "./montos.js";
import { dividirEnSubpedidos } from "./enrutamiento.js";
import { alertasStock, limitesDe, notificacionesPara } from "./alertas.js";
import {
  cajasAsignadas,
  personalAsignado,
  validarCajaBarra,
  validarMiembrosBarra,
  validarPersonalBarra,
} from "./barras.js";
import { planificarEdicion, puedeEditarPedido } from "./edicion.js";
import { rankingMes, rankingSemana } from "./ranking.js";
import {
  activosDeFecha,
  esDiaOperacion,
  sectoresDeMozo,
} from "./programacion.js";
import {
  aplicarMerma,
  crearMerma,
  stockDe,
  validarMerma,
} from "./inventario.js";
import { conciliarProducto, diferenciaSobrante, sobranteEsperado, compararApertura, turnoAnteriorCerrado } from "./conciliacion.js";
import {
  fechaSimuladaPorDefecto,
  resolverFechaOperacion,
  timestampEnFecha,
} from "./fechas.js";

function texto(valor) {
  if (typeof valor === "string") return valor;
  if (valor === undefined) return "undefined";
  return JSON.stringify(valor);
}

function comparar(esperado, actual) {
  return {
    pasa: JSON.stringify(esperado) === JSON.stringify(actual),
    esperado: texto(esperado),
    actual: texto(actual),
  };
}

function afirmar(condicion, esperado, actual) {
  return { pasa: Boolean(condicion), esperado: texto(esperado), actual: texto(actual) };
}

export function ejecutarPruebas() {
  const suites = [];
  let suiteActual = null;

  const suite = (nombre) => {
    suiteActual = { nombre, casos: [] };
    suites.push(suiteActual);
  };

  const caso = (nombre, funcion) => {
    try {
      const resultado = funcion();
      suiteActual.casos.push({
        nombre,
        pasa: Boolean(resultado.pasa),
        esperado: resultado.esperado,
        actual: resultado.actual,
      });
    } catch (error) {
      suiteActual.casos.push({
        nombre,
        pasa: false,
        esperado: "La prueba se ejecuta sin errores.",
        actual: error.message,
      });
    }
  };

  const productos = obtener("productos");
  const categorias = obtener("categorias");
  const cajas = obtener("cajas");
  const barras = obtener("barras");
  const usuarios = obtener("usuarios");
  const sectores = obtener("sectores");
  const programacion = obtener("programacion");
  const config = obtener("config");
  const inventario = obtener("inventario");

  const catalogo = { productos, categorias, cajas };
  const mozo1 = usuarios.find((u) => u.id === "u-mozo1");
  const mozo2 = usuarios.find((u) => u.id === "u-mozo2");

  /* ---------------- Enrutamiento ---------------- */
  suite("Enrutamiento por caja y montos");

  caso("6 cervezas + 5 daiquiris se dividen en 2 cajas", () => {
    const subpedidos = dividirEnSubpedidos(
      [
        { productoId: "cerveza-pilsen", cantidad: 6 },
        { productoId: "trago-daiquiri-uva", cantidad: 5 },
      ],
      catalogo,
    );
    const resumen = subpedidos.map((sub) => ({
      caja: sub.cajaId,
      monto: sub.monto,
      barra: sub.barraId,
    }));
    return comparar(
      [
        { caja: "caja-cerveza", monto: 60, barra: "barra-cerveza" },
        { caja: "caja-tragos", monto: 110, barra: "barra-bartender" },
      ],
      resumen,
    );
  });

  caso("Dos categorías de la misma caja forman un solo subpedido", () => {
    const subpedidos = dividirEnSubpedidos(
      [
        { productoId: "cerveza-pilsen", cantidad: 2 },
        { productoId: "bebida-agua", cantidad: 3 },
      ],
      catalogo,
    );
    return comparar(
      { cantidad: 1, monto: 35, categorias: ["bebida", "cerveza"] },
      {
        cantidad: subpedidos.length,
        monto: subpedidos[0]?.monto,
        categorias: [...(subpedidos[0]?.categoriaIds || [])].sort(),
      },
    );
  });

  caso("Totales por categoría y total general", () => {
    const totales = calcularTotales([
      { categoriaId: "cerveza", precio: 10, cantidad: 6 },
      { categoriaId: "trago", precio: 22, cantidad: 5 },
    ]);
    return comparar({ porCategoria: { cerveza: 60, trago: 110 }, total: 170 }, totales);
  });

  caso("Los montos con decimales se redondean a dos cifras", () => {
    const totales = calcularTotales([
      { categoriaId: "prueba", precio: 0.1, cantidad: 3 },
    ]);
    return comparar(0.3, totales.total);
  });

  /* ---------------- Estados ---------------- */
  suite("Máquina de estados");

  caso("Transiciones válidas del subpedido", () => {
    return comparar(
      [true, true, true, true, true],
      [
        transicionValida("pendiente-cobro", "cobrado"),
        transicionValida("cobrado", "pendiente"),
        transicionValida("pendiente", "en-proceso"),
        transicionValida("en-proceso", "por-entregar"),
        transicionValida("por-entregar", "entregado"),
      ],
    );
  });

  caso("La cabecera del pedido también respeta su máquina de estados", () => {
    return comparar(
      [true, true, false, false],
      [
        transicionValida("creado", "pendiente-cobro", "pedido"),
        transicionValida("pendiente-cobro", "cancelado", "pedido"),
        transicionValida("creado", "entregado", "pedido"),
        transicionValida("entregado", "cancelado", "pedido"),
      ],
    );
  });

  caso("No se puede saltar de cobrado a entregado ni avanzar un entregado", () => {
    return comparar(
      [false, false, false],
      [
        transicionValida("cobrado", "entregado"),
        transicionValida("entregado", "por-entregar"),
        transicionValida("cancelado", "pendiente"),
      ],
    );
  });

  caso("El flujo de barra avanza con tres pasos", () => {
    let estado = "pendiente";
    const pasos = [];
    for (let i = 0; i < 3; i += 1) {
      estado = avanzarEstado(estado);
      pasos.push(estado);
    }
    return comparar(["en-proceso", "por-entregar", "entregado"], pasos);
  });

  caso("Solo se cancela antes de preparar", () => {
    return comparar(
      [true, true, false],
      [
        sePuedeCancelar("pendiente-cobro"),
        sePuedeCancelar("pendiente"),
        sePuedeCancelar("en-proceso"),
      ],
    );
  });

  caso("La cabecera resume el subpedido menos avanzado", () => {
    return comparar(
      ["en-proceso", "entregado", "creado", "cancelado"],
      [
        resumirEstadoPedido([{ estado: "en-proceso" }, { estado: "por-entregar" }]),
        resumirEstadoPedido([{ estado: "entregado" }, { estado: "cancelado" }]),
        resumirEstadoPedido([]),
        resumirEstadoPedido([{ estado: "cancelado" }, { estado: "cancelado" }]),
      ],
    );
  });

  /* ---------------- Edición ---------------- */
  suite("Edición de pedidos y ajustes");

  const pedidoBase = {
    id: "ped-prueba",
    mesaId: "mesa-01",
    sectorId: "sec-segundo",
    mozoId: "u-mozo1",
    estado: "pendiente-cobro",
    creadoEn: "2026-11-15T20:00:00-05:00",
  };

  caso("Un mozo del mismo sector puede editar antes de preparar", () => {
    return comparar(
      true,
      puedeEditarPedido({
        pedido: pedidoBase,
        subpedidos: [
          {
            id: "sub-prueba",
            pedidoId: "ped-prueba",
            cajaId: "caja-cerveza",
            estado: "pendiente-cobro",
            monto: 60,
          },
        ],
        usuario: mozo1,
        programacion,
      }).permitida,
    );
  });

  caso("Un mozo de otro sector no puede editar", () => {
    return comparar(
      false,
      puedeEditarPedido({
        pedido: pedidoBase,
        subpedidos: [
          {
            id: "sub-prueba",
            pedidoId: "ped-prueba",
            cajaId: "caja-cerveza",
            estado: "pendiente-cobro",
            monto: 60,
          },
        ],
        usuario: mozo2,
        programacion,
      }).permitida,
    );
  });

  caso("Un pedido en proceso queda bloqueado", () => {
    return comparar(
      false,
      puedeEditarPedido({
        pedido: { ...pedidoBase, estado: "en-proceso" },
        subpedidos: [
          {
            id: "sub-prueba",
            pedidoId: "ped-prueba",
            cajaId: "caja-cerveza",
            estado: "en-proceso",
            monto: 60,
          },
        ],
        usuario: mozo1,
        programacion,
      }).permitida,
    );
  });

  caso("Editar un pedido ya cobrado genera ajuste por cobrar", () => {
    const plan = planificarEdicion({
      pedido: { ...pedidoBase, estado: "cobrado" },
      subpedidos: [
        {
          id: "sub-prueba",
          pedidoId: "ped-prueba",
          cajaId: "caja-cerveza",
          estado: "cobrado",
          cobroId: "cob-prueba",
          monto: 60,
        },
      ],
      items: [{ productoId: "cerveza-pilsen", cantidad: 8 }],
      usuario: mozo1,
      catalogo,
      programacion,
    });
    return comparar(
      { ok: true, total: 80, ajustes: [{ diferencia: 20, sentido: "cobrar" }] },
      {
        ok: plan.ok,
        total: plan.totales?.total,
        ajustes: (plan.ajustes || []).map((a) => ({
          diferencia: a.diferencia,
          sentido: a.sentido,
        })),
      },
    );
  });

  caso("Si el nuevo monto es menor, el ajuste es por devolver", () => {
    const ajuste = calcularAjuste({ anterior: 60, nuevo: 40, cobrado: true });
    return comparar(
      { requiereAjuste: true, anterior: 60, nuevo: 40, diferencia: -20, sentido: "devolver" },
      ajuste,
    );
  });

  /* ---------------- Ranking ---------------- */
  suite("Ranking de más pedidos");

  const pedidosRanking = [
    { id: "r1", estado: "pendiente-cobro", creadoEn: "2026-11-14T20:00:00-05:00" },
    { id: "r2", estado: "pendiente", creadoEn: "2026-11-15T21:00:00-05:00" },
    { id: "r3", estado: "entregado", creadoEn: "2026-11-20T21:00:00-05:00" },
    { id: "r4", estado: "cancelado", creadoEn: "2026-11-14T21:00:00-05:00" },
  ];
  const subpedidosRanking = [
    {
      id: "s1",
      pedidoId: "r1",
      estado: "pendiente-cobro",
      items: [
        { productoId: "cerveza-pilsen", nombre: "Pilsen Callao", cantidad: 6, subtotal: 60 },
        { productoId: "bebida-agua", nombre: "Agua mineral", cantidad: 2, subtotal: 10 },
      ],
    },
    {
      id: "s2",
      pedidoId: "r2",
      estado: "pendiente",
      items: [
        { productoId: "cerveza-pilsen", nombre: "Pilsen Callao", cantidad: 3, subtotal: 30 },
      ],
    },
    {
      id: "s3",
      pedidoId: "r3",
      estado: "entregado",
      items: [
        { productoId: "cerveza-pilsen", nombre: "Pilsen Callao", cantidad: 10, subtotal: 100 },
      ],
    },
    {
      id: "s4",
      pedidoId: "r4",
      estado: "cancelado",
      items: [
        { productoId: "cerveza-pilsen", nombre: "Pilsen Callao", cantidad: 100, subtotal: 1000 },
      ],
    },
  ];

  caso("Ranking de la semana (lunes a domingo)", () => {
    const ranking = rankingSemana({
      fecha: "2026-11-15",
      pedidos: pedidosRanking,
      subpedidos: subpedidosRanking,
      productos,
    });
    return comparar(
      [
        { productoId: "cerveza-pilsen", cantidad: 9 },
        { productoId: "bebida-agua", cantidad: 2 },
      ],
      ranking.map((r) => ({ productoId: r.productoId, cantidad: r.cantidad })),
    );
  });

  caso("Ranking del mes incluye todas las semanas", () => {
    const ranking = rankingMes({
      fecha: "2026-11-15",
      pedidos: pedidosRanking,
      subpedidos: subpedidosRanking,
      productos,
      limite: 1,
    });
    return comparar(
      [{ productoId: "cerveza-pilsen", cantidad: 19 }],
      ranking.map((r) => ({ productoId: r.productoId, cantidad: r.cantidad })),
    );
  });

  /* ---------------- Programación ---------------- */
  suite("Programación y sectorización");

  caso("El viernes 13 hay personal y barras programadas", () => {
    const activos = activosDeFecha({
      programacion,
      fecha: "2026-11-13",
      usuarios,
      sectores,
      barras,
      config,
    });
    return comparar(
      { opera: true, mozos: 4, barras: 2, sectores: 4 },
      {
        opera: activos.esDiaOperacion,
        mozos: activos.mozos.length,
        barras: activos.barras.length,
        sectores: activos.sectores.length,
      },
    );
  });

  caso("El jueves no es día de operación", () => {
    return comparar(
      { opera: false, mozos: 0 },
      {
        opera: esDiaOperacion("2026-11-12", config),
        mozos: activosDeFecha({
          programacion,
          fecha: "2026-11-12",
          usuarios,
          sectores,
          barras,
          config,
        }).mozos.length,
      },
    );
  });

  caso("La programación semanal se aplica al domingo", () => {
    const semanal = [
      {
        id: "sem-prueba",
        semana: "2026-11-09",
        dias: ["domingo"],
        mozos: ["u-mozo1"],
        cajas: ["caja-cerveza"],
        barras: ["barra-cerveza"],
        sectores: ["sec-segundo"],
        asignacionesMozos: { "u-mozo1": ["sec-segundo"] },
      },
    ];
    const activos = activosDeFecha({
      programacion: semanal,
      fecha: "2026-11-15",
      usuarios,
      sectores,
      barras,
      config,
    });
    return comparar(
      { programada: true, mozos: 1, sectores: ["sec-segundo"] },
      {
        programada: activos.programada,
        mozos: activos.mozos.length,
        sectores: activos.sectores.map((s) => s.id),
      },
    );
  });

  caso("Los sectores del mozo salen de la programación", () => {
    return comparar(
      ["sec-segundo"],
      sectoresDeMozo(mozo1, { programacion, fecha: "2026-11-15" }),
    );
  });

  /* ---------------- Mermas e inventario ---------------- */
  suite("Mermas e inventario");

  const mermaCaja = {
    productoId: "cerveza-pilsen",
    cantidad: 2,
    motivo: "Rotura",
    ubicacionTipo: "caja",
    ubicacionId: "caja-cerveza",
    usuarioId: "u-caja1",
  };

  caso("La merma descuenta stock sin tocar la colección original", () => {
    const antes = stockDe(inventario, "cerveza-pilsen", "caja-cerveza");
    const resultado = aplicarMerma(inventario, mermaCaja, { barras });
    return comparar(
      { ok: true, antes: 48, despues: 46, original: 48 },
      {
        ok: resultado.ok,
        antes,
        despues: resultado.ok
          ? stockDe(resultado.inventario, "cerveza-pilsen", "caja-cerveza")
          : null,
        original: stockDe(inventario, "cerveza-pilsen", "caja-cerveza"),
      },
    );
  });

  caso("No se puede descontar más stock del disponible", () => {
    const resultado = aplicarMerma(
      inventario,
      { ...mermaCaja, cantidad: 999 },
      { barras },
    );
    return afirmar(
      !resultado.ok && resultado.motivo.includes("Stock insuficiente"),
      "Rechazada por stock insuficiente",
      resultado.ok ? "Aceptada" : resultado.motivo,
    );
  });

  caso("La merma de barra descuenta la caja de la barra", () => {
    const resultado = aplicarMerma(
      inventario,
      {
        productoId: "trago-daiquiri-uva",
        cantidad: 1,
        motivo: "Derrame",
        ubicacionTipo: "barra",
        ubicacionId: "barra-bartender",
        usuarioId: "u-bart1",
      },
      { barras },
    );
    return comparar(
      { ok: true, ubicacion: "caja-tragos", stock: 29 },
      {
        ok: resultado.ok,
        ubicacion: resultado.ubicacion,
        stock: resultado.ok
          ? stockDe(resultado.inventario, "trago-daiquiri-uva", "caja-tragos")
          : null,
      },
    );
  });

  caso("Se rechazan motivos de merma desconocidos", () => {
    return comparar(
      false,
      validarMerma({ ...mermaCaja, motivo: "Porque sí" }).valida,
    );
  });

  caso("Las mermas de barra quedan pendientes de confirmación", () => {
    const merma = crearMerma({
      id: "merma-prueba",
      productoId: "trago-mojito",
      cantidad: 1,
      motivo: "Derrame",
      ubicacionTipo: "barra",
      ubicacionId: "barra-bartender",
      usuarioId: "u-bart1",
    });
    return comparar("pendiente", merma.estado);
  });

  caso("Sobrante esperado y diferencia de conteo", () => {
    return comparar(
      { esperado: 26, diferencia: -1 },
      {
        esperado: sobranteEsperado(48, 0, 20, 2),
        diferencia: diferenciaSobrante(25, sobranteEsperado(48, 0, 20, 2)),
      },
    );
  });

  /* ---------------- Conciliación ---------------- */
  suite("Conciliación por producto");

  caso("Almacén, caja, ventas, mermas y devolución cuadran", () => {
    const resultado = conciliarProducto({
      productoId: "cerveza-pilsen",
      cajas: ["caja-cerveza"],
      inicial: { almacen: 100, "caja-cerveza": 0 },
      movimientos: [
        {
          tipo: "entrega",
          productoId: "cerveza-pilsen",
          cantidad: 50,
          origen: "almacen",
          destino: "caja-cerveza",
        },
        {
          tipo: "devolucion",
          productoId: "cerveza-pilsen",
          cantidad: 18,
          origen: "caja-cerveza",
          destino: "almacen",
        },
      ],
      subpedidos: [
        {
          cajaId: "caja-cerveza",
          estado: "entregado",
          items: [{ productoId: "cerveza-pilsen", cantidad: 30 }],
        },
      ],
      mermas: [
        {
          productoId: "cerveza-pilsen",
          cantidad: 2,
          ubicacionTipo: "caja",
          ubicacionId: "caja-cerveza",
          estado: "confirmada",
        },
        {
          productoId: "cerveza-pilsen",
          cantidad: 1,
          ubicacionTipo: "almacen",
          ubicacionId: "almacen",
          estado: "confirmada",
        },
      ],
      actual: { almacen: 67, "caja-cerveza": 0 },
    });

    return comparar(
      {
        almacenEsperado: 67,
        almacenDiferencia: 0,
        cajaEsperada: 0,
        cajaDiferencia: 0,
        vendido: 30,
      },
      {
        almacenEsperado: resultado.almacen.esperado,
        almacenDiferencia: resultado.almacen.diferencia,
        cajaEsperada: resultado.cajas["caja-cerveza"].esperado,
        cajaDiferencia: resultado.cajas["caja-cerveza"].diferencia,
        vendido: resultado.totales.vendido,
      },
    );
  });

  caso("Una merma de barra confirmada entra en la conciliación de su caja", () => {
    const resultado = conciliarProducto({
      productoId: "trago-daiquiri-uva",
      cajas: ["caja-tragos"],
      inicial: { almacen: 10, "caja-tragos": 10 },
      mermas: [
        {
          productoId: "trago-daiquiri-uva",
          cantidad: 1,
          ubicacionTipo: "barra",
          ubicacionId: "barra-bartender",
          estado: "confirmada",
        },
      ],
      barras,
    });
    return comparar(1, resultado.cajas["caja-tragos"].merma);
  });

  caso("Una merma pendiente de confirmar no altera el reporte", () => {
    const resultado = conciliarProducto({
      productoId: "trago-daiquiri-uva",
      cajas: ["caja-tragos"],
      inicial: { almacen: 10, "caja-tragos": 10 },
      mermas: [
        {
          productoId: "trago-daiquiri-uva",
          cantidad: 1,
          ubicacionTipo: "barra",
          ubicacionId: "barra-bartender",
          estado: "pendiente",
        },
      ],
      barras,
    });
    return comparar(0, resultado.cajas["caja-tragos"].merma);
  });

  /* ---------------- Modo demostración ---------------- */
  suite("Fecha de operación y modo demostración");

  caso("Un día de operación usa la fecha real", () => {
    const resultado = resolverFechaOperacion({
      config,
      programacion,
      hoy: new Date(2026, 10, 15, 12, 0, 0),
    });
    return comparar(
      { fecha: "2026-11-15", simulada: false, dia: "domingo" },
      { fecha: resultado.fecha, simulada: resultado.simulada, dia: resultado.dia },
    );
  });

  caso("Un día no operativo usa la fecha simulada más cercana", () => {
    const resultado = resolverFechaOperacion({
      config,
      programacion,
      hoy: new Date(2026, 10, 12, 12, 0, 0),
    });
    return comparar(
      { fecha: "2026-11-13", simulada: true, dia: "viernes" },
      { fecha: resultado.fecha, simulada: resultado.simulada, dia: resultado.dia },
    );
  });

  caso("El administrador puede fijar la fecha simulada", () => {
    const resultado = resolverFechaOperacion({
      config: { ...config, fechaSimulada: "2026-11-14" },
      programacion,
      hoy: new Date(2026, 10, 12, 12, 0, 0),
    });
    return comparar(
      { fecha: "2026-11-14", simulada: true },
      { fecha: resultado.fecha, simulada: resultado.simulada },
    );
  });

  caso("La fecha por defecto es el viernes o sábado programado más cercano", () => {
    return comparar(
      "2026-11-14",
      fechaSimuladaPorDefecto(programacion, new Date(2026, 10, 15, 12, 0, 0)),
    );
  });

  caso("Las marcas de tiempo caen en la fecha simulada", () => {
    return comparar(
      "2026-11-14T22:30:00-05:00",
      timestampEnFecha("2026-11-14", new Date("2026-11-20T03:30:00Z")),
    );
  });

  /* ---------------- Estado visual de mesas ---------------- */
  suite("Estado visual de mesas");

  caso("Una mesa libre sin pedidos activos se pinta libre", () => {
    return comparar(
      { estado: "libre", pedidosActivos: 0 },
      estadoVisualMesa({ id: "m1", estado: "libre" }, []),
    );
  });

  caso("Un pedido activo ocupa la mesa y suma al contador", () => {
    return comparar(
      { estado: "ocupada", pedidosActivos: 2 },
      estadoVisualMesa({ id: "m1", estado: "libre" }, [
        { mesaId: "m1", estado: "pendiente-cobro" },
        { mesaId: "m1", estado: "en-proceso" },
        { mesaId: "m2", estado: "por-entregar" },
      ]),
    );
  });

  caso("Un pedido por entregar pinta la mesa en modo entregar", () => {
    return comparar(
      { estado: "entregar", pedidosActivos: 2 },
      estadoVisualMesa({ id: "m1", estado: "ocupada" }, [
        { mesaId: "m1", estado: "pendiente" },
        { mesaId: "m1", estado: "por-entregar" },
      ]),
    );
  });

  caso("Los pedidos entregados o cancelados no cuentan", () => {
    return comparar(
      { estado: "libre", pedidosActivos: 0 },
      estadoVisualMesa({ id: "m1", estado: "libre" }, [
        { mesaId: "m1", estado: "entregado" },
        { mesaId: "m1", estado: "cancelado" },
      ]),
    );
  });

  /* ---------------- Límites dobles, alertas y notificaciones ---------------- */
  suite("Stock de caja/barra y notificaciones");

  caso("Los límites de caja son independientes de los de almacén", () => {
    const producto = {
      minStock: 20, maxStock: 120, minStockCaja: 5, maxStockCaja: 30,
    };
    return comparar(
      [{ min: 20, max: 120 }, { min: 5, max: 30 }],
      [limitesDe(producto, "almacen"), limitesDe(producto, "caja")],
    );
  });

  caso("Sin límites de caja se usan los de almacén", () => {
    return comparar(
      { min: 8, max: 40 },
      limitesDe({ minStock: 8, maxStock: 40 }, "caja"),
    );
  });

  caso("Alerta de stock bajo en caja usa el mínimo de caja", () => {
    const alertas = alertasStock({
      productos: [{
        id: "p-prueba", nombre: "Producto", categoriaId: "cat-prueba", activo: true,
        minStock: 20, maxStock: 120, minStockCaja: 5, maxStockCaja: 30,
      }],
      inventario: [{ productoId: "p-prueba", ubicacion: "caja-prueba", cantidad: 3 }],
      ubicaciones: [{ tipo: "caja", id: "caja-prueba", etiqueta: "Caja 1", stock: "caja-prueba", categoriaIds: ["cat-prueba"] }],
    });
    return comparar(
      [{ nivel: "bajo", cantidad: 3, min: 5, max: 30 }],
      alertas.map((a) => ({ nivel: a.nivel, cantidad: a.cantidad, min: a.min, max: a.max })),
    );
  });

  caso("Las alertas respetan las categorías de la ubicación", () => {
    const alertas = alertasStock({
      productos: [{ id: "p", nombre: "P", categoriaId: "trago", activo: true, minStockCaja: 10 }],
      inventario: [{ productoId: "p", ubicacion: "caja-prueba", cantidad: 1 }],
      ubicaciones: [{ tipo: "caja", id: "caja-prueba", etiqueta: "Caja 1", stock: "caja-prueba", categoriaIds: ["cerveza"] }],
    });
    return comparar(0, alertas.length);
  });

  caso("El cajero ve alertas de su caja y sus pedidos pendientes", () => {
    const notificaciones = notificacionesPara(
      { rol: "cajero", cajaId: "caja-prueba" },
      {
        productos: [{
          id: "p", nombre: "P", categoriaId: "cat", activo: true,
          minStock: 10, maxStock: 100, minStockCaja: 5, maxStockCaja: 20,
        }],
        inventario: [{ productoId: "p", ubicacion: "caja-prueba", cantidad: 2 }],
        cajas: [{ id: "caja-prueba", nombre: "Caja 1", categoriaIds: ["cat"], barraIds: [] }],
        barras: [],
        solicitudesAlmacen: [{
          id: "sol-prueba", productoId: "p", cantidad: 5,
          destino: "caja-prueba", destinoEtiqueta: "Caja · Caja 1", estado: "pendiente",
        }],
      },
    );
    return comparar(
      ["stock", "solicitud"],
      notificaciones.map((n) => n.tipo),
    );
  });

  caso("Un subpedido conserva todas las barras disponibles de su caja", () => {
    const subpedidos = dividirEnSubpedidos(
      [{ productoId: "p-prueba", cantidad: 2 }],
      {
        productos: [{ id: "p-prueba", nombre: "Producto", categoriaId: "cat-prueba", precio: 10 }],
        categorias: [{ id: "cat-prueba", cajaId: "caja-prueba" }],
        cajas: [{ id: "caja-prueba", nombre: "Caja 1", barraIds: ["barra-a", "barra-b"], barraId: "barra-a" }],
      },
    );
    return comparar(
      { barraId: "barra-a", barraIds: ["barra-a", "barra-b"] },
      { barraId: subpedidos[0]?.barraId, barraIds: subpedidos[0]?.barraIds },
    );
  });

  caso("Cada categoría se enruta a su barra configurada, aunque la caja tenga varias", () => {
    const subpedidos = dividirEnSubpedidos(
      [
        { productoId: "p-trago", cantidad: 1 },
        { productoId: "p-cerveza", cantidad: 1 },
      ],
      {
        productos: [
          { id: "p-trago", nombre: "Trago", categoriaId: "cat-trago", precio: 20 },
          { id: "p-cerveza", nombre: "Cerveza", categoriaId: "cat-cerveza", precio: 10 },
        ],
        categorias: [
          { id: "cat-trago", cajaId: "caja-1", barraId: "barra-b" },
          { id: "cat-cerveza", cajaId: "caja-1", barraId: "barra-a" },
        ],
        cajas: [{ id: "caja-1", barraIds: ["barra-a", "barra-b"], barraId: "barra-a" }],
      },
    );
    return comparar(
      [
        { barraId: "barra-a", categorias: ["cat-cerveza"] },
        { barraId: "barra-b", categorias: ["cat-trago"] },
      ],
      subpedidos.map((sub) => ({ barraId: sub.barraId, categorias: sub.categoriaIds })),
    );
  });

  suite("Límites de personal y cajas por barra");

  caso("La barra bloquea personal y cajas por encima de su límite", () => {
    const barra = {
      id: "barra-1", nombre: "Barra 1",
      cajasMax: 1, personalAtencion: 1, maxBartender: 1,
    };
    const usuarios = [
      { id: "u1", rol: "bartender", barraId: "barra-1", activo: true },
      { id: "u2", rol: "atencion_barra", barraId: "barra-1", activo: true },
    ];
    const cajas = [{ id: "caja-1", barraIds: ["barra-1"] }];
    return comparar(
      { asignados: { bartenders: 1, atencion: 1 }, cajas: 1, validaciones: [false, false, false, true] },
      {
        asignados: {
          bartenders: personalAsignado("barra-1", usuarios).bartenders,
          atencion: personalAsignado("barra-1", usuarios).atencion,
        },
        cajas: cajasAsignadas("barra-1", cajas).length,
        validaciones: [
          validarPersonalBarra({ barra, rol: "bartender", usuarios }).valida,
          validarPersonalBarra({ barra, rol: "atencion_barra", usuarios }).valida,
          validarCajaBarra({ barra, cajas }).valida,
          // Editar el mismo usuario o caja no cuenta doble.
          validarPersonalBarra({ barra, rol: "bartender", usuarios, excluirUsuarioId: "u1" }).valida,
        ],
      },
    );
  });

  caso("Los miembros de una barra no pueden exceder el aforo por rol", () => {
    const barra = {
      id: "barra-1", nombre: "Barra 1",
      cajasMax: 1, personalAtencion: 1, maxBartender: 1,
    };
    const usuarios = [
      { id: "u1", rol: "bartender", barraId: "barra-1", activo: true },
      { id: "u2", rol: "bartender", barraId: "barra-1", activo: true },
      { id: "u3", rol: "atencion_barra", barraId: "barra-1", activo: true },
    ];
    return comparar(
      [false, true],
      [
        validarMiembrosBarra({ barra, usuarios, miembros: ["u1", "u2"] }).valida,
        validarMiembrosBarra({ barra, usuarios, miembros: ["u1", "u3"] }).valida,
      ],
    );
  });

  caso("Un bartender no se asigna a una barra de solo atención", () => {
    const usuarios = [{ id: "u1", rol: "bartender", activo: true }];
    return comparar(
      [false, true, false],
      [
        validarPersonalBarra({
          barra: { id: "b1", nombre: "Atención", tipo: "atencion_barra", personalAtencion: 2, maxBartender: 0 },
          rol: "bartender",
          usuarios,
        }).valida,
        validarPersonalBarra({
          barra: { id: "b2", nombre: "Mixta", tipo: "mixta", personalAtencion: 2, maxBartender: 2 },
          rol: "bartender",
          usuarios,
        }).valida,
        validarMiembrosBarra({
          barra: { id: "b1", nombre: "Atención", tipo: "atencion_barra", personalAtencion: 2, maxBartender: 0 },
          usuarios,
          miembros: ["u1"],
        }).valida,
      ],
    );
  });

  caso("El bartender no recibe alertas de categorías de otra barra", () => {
    const productos = [
      { id: "p-trago", nombre: "Trago", categoriaId: "trago", activo: true, minStockCaja: 5, maxStockCaja: 30 },
      { id: "p-cerveza", nombre: "Cerveza", categoriaId: "cerveza", activo: true, minStockCaja: 5, maxStockCaja: 30 },
      { id: "p-insumo", nombre: "Limón", categoriaId: "insumo", activo: true, minStockCaja: 5, maxStockCaja: 30 },
    ];
    const inventario = [
      { productoId: "p-trago", ubicacion: "caja-tragos", cantidad: 1 },
      { productoId: "p-cerveza", ubicacion: "caja-tragos", cantidad: 1 },
      { productoId: "p-insumo", ubicacion: "caja-tragos", cantidad: 1 },
    ];
    const cajas = [{
      id: "caja-tragos", nombre: "Caja tragos", categoriaIds: ["trago"], barraIds: ["barra-bartender"],
    }];
    const barras = [{
      id: "barra-bartender", nombre: "Barra tragos", cajaId: "caja-tragos", categoriaIds: ["trago"],
    }];
    const categorias = [
      { id: "trago", cajaId: "caja-tragos", barraId: "barra-bartender" },
      { id: "insumo", cajaId: "caja-tragos", barraId: "barra-bartender" },
      { id: "cerveza", cajaId: "caja-cerveza", barraId: "barra-cerveza" },
    ];
    const notificaciones = notificacionesPara(
      { rol: "bartender", barraId: "barra-bartender" },
      { productos, inventario, cajas, barras, categorias, solicitudesAlmacen: [] },
    );
    return comparar(
      ["Limón · Barra tragos", "Trago · Barra tragos"],
      notificaciones.map((n) => n.titulo).sort(),
    );
  });

  suite("Apertura contra el cierre anterior");

  caso("La apertura se compara con el último cierre cerrado antes de la fecha", () => {
    const turnos = [
      { id: "t1", cajaId: "c1", fecha: "2026-11-10", estado: "cerrado", conteoFinal: { p: 10 } },
      { id: "t2", cajaId: "c1", fecha: "2026-11-12", estado: "cerrado", conteoFinal: { p: 20 } },
      { id: "t3", cajaId: "c1", fecha: "2026-11-13", estado: "abierto", conteoFinal: {} },
      { id: "t4", cajaId: "c1", fecha: "2026-11-14", estado: "cerrado", conteoFinal: { p: 99 } },
    ];
    const anterior = turnoAnteriorCerrado(turnos, "c1", "2026-11-14");
    return comparar(
      {
        fecha: "2026-11-12",
        filas: [
          { productoId: "p", anterior: 20, inicial: 18, diferencia: -2 },
          { productoId: "q", anterior: null, inicial: 4, diferencia: null },
        ],
      },
      { fecha: anterior?.fecha, filas: compararApertura(anterior, { p: 18, q: 4 }) },
    );
  });

  caso("La alerta de stock se dispara al llegar exactamente al mínimo", () => {
    const alertas = alertasStock({
      productos: [{
        id: "p", nombre: "P", categoriaId: "cat", activo: true,
        minStockCaja: 5, maxStockCaja: 30,
      }],
      inventario: [{ productoId: "p", ubicacion: "caja-1", cantidad: 5 }],
      ubicaciones: [{ tipo: "caja", id: "caja-1", etiqueta: "Caja 1", stock: "caja-1", categoriaIds: ["cat"] }],
    });
    return comparar(
      [{ nivel: "bajo", cantidad: 5, min: 5 }],
      alertas.map((a) => ({ nivel: a.nivel, cantidad: a.cantidad, min: a.min })),
    );
  });

  caso("El personal de barra ve la alerta con el nombre de su barra", () => {
    const notificaciones = notificacionesPara(
      { rol: "bartender", barraId: "barra-1" },
      {
        productos: [{
          id: "p", nombre: "Pilsen", categoriaId: "cerveza", activo: true,
          minStockCaja: 5, maxStockCaja: 30,
        }],
        inventario: [{ productoId: "p", ubicacion: "caja-1", cantidad: 2 }],
        cajas: [{ id: "caja-1", nombre: "Caja 1", categoriaIds: ["cerveza"], barraIds: ["barra-1"] }],
        barras: [{ id: "barra-1", nombre: "Barra 1", cajaId: "caja-1" }],
        solicitudesAlmacen: [],
      },
    );
    return comparar(
      [{ tipo: "stock", titulo: "Pilsen · Barra 1" }],
      notificaciones.map((n) => ({ tipo: n.tipo, titulo: n.titulo })),
    );
  });

  const resumen = suites.reduce(
    (acumulado, item) => {
      for (const prueba of item.casos) {
        acumulado.total += 1;
        if (prueba.pasa) acumulado.pasan += 1;
        else acumulado.fallan += 1;
      }
      return acumulado;
    },
    { total: 0, pasan: 0, fallan: 0 },
  );

  return { suites, resumen };
}
