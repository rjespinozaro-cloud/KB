/**
 * Sectorización y programación.
 *
 * La empresa opera solo los días configurados (por defecto viernes, sábado y
 * domingo). Una programación puede ser de una fecha exacta o de una semana
 * (campo "semana" con el lunes de esa semana).
 */

export const DIAS_SEMANA = [
  "domingo",
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "sabado",
];

export function aFechaLocal(fecha) {
  if (fecha instanceof Date) return new Date(fecha.getTime());
  if (typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    const [anio, mes, dia] = fecha.split("-").map(Number);
    return new Date(anio, mes - 1, dia);
  }
  const resultado = new Date(fecha);
  if (Number.isNaN(resultado.getTime())) {
    throw new Error(`Fecha inválida: ${fecha}`);
  }
  return resultado;
}

export function fechaISO(fecha) {
  const valor = aFechaLocal(fecha);
  const anio = valor.getFullYear();
  const mes = String(valor.getMonth() + 1).padStart(2, "0");
  const dia = String(valor.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

export function nombreDia(fecha) {
  return DIAS_SEMANA[aFechaLocal(fecha).getDay()];
}

/** Lunes de la semana de la fecha, en formato YYYY-MM-DD. */
export function inicioSemana(fecha) {
  const valor = aFechaLocal(fecha);
  const desplazamiento = (valor.getDay() + 6) % 7;
  valor.setDate(valor.getDate() - desplazamiento);
  return fechaISO(valor);
}

export function esDiaOperacion(fecha, config) {
  if (!config?.diasOperacion?.length) return true;
  return config.diasOperacion.includes(nombreDia(fecha));
}

/**
 * Busca la programación aplicable: primero la fecha exacta y luego la semana.
 * Una entrada de semana puede limitarse con "dias": ["viernes", "sabado"].
 */
export function programacionParaFecha(programacion = [], fecha) {
  const dia = fechaISO(fecha);
  const lunes = inicioSemana(fecha);
  const nombre = nombreDia(fecha);

  const exacta = programacion.find((entrada) => entrada.fecha === dia);
  if (exacta) return exacta;

  return (
    programacion.find(
      (entrada) =>
        entrada.semana === lunes &&
        (!Array.isArray(entrada.dias) || entrada.dias.includes(nombre)),
    ) || null
  );
}

function porIds(ids = [], coleccion = []) {
  const mapa = new Map(coleccion.map((elemento) => [elemento.id, elemento]));
  return ids.map((id) => mapa.get(id)).filter(Boolean);
}

/**
 * Devuelve quiénes están activos en una fecha según la programación.
 * Si la fecha no es día de operación, no hay personal activo.
 */
export function activosDeFecha({
  programacion = [],
  fecha,
  usuarios = [],
  sectores = [],
  cajas = [],
  grupos = [],
  config = null,
} = {}) {
  const dia = fechaISO(fecha);
  const entrada = programacionParaFecha(programacion, fecha);
  const opera = esDiaOperacion(fecha, config);

  if (!entrada || !opera) {
    return {
      fecha: dia,
      dia: nombreDia(fecha),
      esDiaOperacion: opera,
      programada: Boolean(entrada),
      entrada,
      mozos: [],
      cajas: [],
      grupos: [],
      sectores: [],
      asignacionesMozos: {},
    };
  }

  const mozos = porIds(entrada.mozos, usuarios).filter(
    (usuario) => usuario.rol === "mozo" && usuario.activo,
  );

  return {
    fecha: dia,
    dia: nombreDia(fecha),
    esDiaOperacion: opera,
    programada: true,
    entrada,
    mozos,
    cajas: porIds(entrada.cajas, cajas),
    grupos: porIds(entrada.grupos, grupos),
    sectores: porIds(entrada.sectores, sectores),
    asignacionesMozos: entrada.asignacionesMozos || {},
  };
}

/** Sectores asignados a un mozo para una fecha (programación o ficha). */
export function sectoresDeMozo(usuario, { programacion = [], fecha } = {}) {
  if (!usuario) return [];
  const entrada = fecha ? programacionParaFecha(programacion, fecha) : null;
  const asignados = entrada?.asignacionesMozos?.[usuario.id];
  if (Array.isArray(asignados)) return asignados;
  return usuario.sectorIds || [];
}

export function mozoPuedeVerSector(usuario, sectorId, opciones) {
  if (usuario?.rol !== "mozo") return false;
  return sectoresDeMozo(usuario, opciones).includes(sectorId);
}
