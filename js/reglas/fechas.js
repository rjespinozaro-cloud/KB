/**
 * Fecha de operación y modo demostración.
 *
 * La empresa opera viernes, sábado y domingo. Si el día real no es de
 * operación, el prototipo usa una fecha simulada (por defecto, el viernes o
 * sábado más cercano con programación sembrada) y lo indica en la interfaz.
 */

import {
  aFechaLocal,
  esDiaOperacion,
  fechaISO,
  inicioSemana,
  nombreDia,
} from "./programacion.js";

export function sumarDias(fecha, dias) {
  const valor = aFechaLocal(fecha);
  valor.setDate(valor.getDate() + dias);
  return fechaISO(valor);
}

export function diferenciaDias(a, b) {
  const fechaA = aFechaLocal(a).getTime();
  const fechaB = aFechaLocal(b).getTime();
  return Math.round((fechaA - fechaB) / 86400000);
}

/** Fechas concretas que cubre una programación (incluye semanas). */
export function fechasProgramadas(programacion = []) {
  const fechas = new Set();

  for (const entrada of programacion) {
    if (entrada.fecha) {
      fechas.add(entrada.fecha);
      continue;
    }
    if (entrada.semana) {
      const dias = Array.isArray(entrada.dias)
        ? entrada.dias
        : ["viernes", "sabado", "domingo"];
      for (const dia of dias) {
        const desplazamiento = {
          lunes: 0,
          martes: 1,
          miercoles: 2,
          jueves: 3,
          viernes: 4,
          sabado: 5,
          domingo: 6,
        }[dia];
        if (desplazamiento != null) {
          fechas.add(sumarDias(entrada.semana, desplazamiento));
        }
      }
    }
  }

  return [...fechas].sort();
}

/**
 * Fecha simulada por defecto: el viernes o sábado programado más cercano
 * a la fecha real. Si no hay programación, busca el viernes/sábado más próximo.
 */
export function fechaSimuladaPorDefecto(programacion = [], hoy = new Date()) {
  const real = fechaISO(hoy);
  const programadas = fechasProgramadas(programacion);
  const candidatas = programadas.length ? programadas : [];

  const viernesSabado = candidatas.filter((fecha) =>
    ["viernes", "sabado"].includes(nombreDia(fecha)),
  );
  const opciones = viernesSabado.length ? viernesSabado : candidatas;

  if (opciones.length) {
    return opciones
      .map((fecha) => ({ fecha, distancia: Math.abs(diferenciaDias(fecha, real)) }))
      .sort(
        (a, b) =>
          a.distancia - b.distancia || a.fecha.localeCompare(b.fecha),
      )[0].fecha;
  }

  // Sin datos de programación: el viernes o sábado más cercano.
  for (let distancia = 0; distancia <= 7; distancia += 1) {
    for (const signo of [-1, 1]) {
      const fecha = sumarDias(real, distancia * signo);
      if (["viernes", "sabado"].includes(nombreDia(fecha))) return fecha;
    }
  }

  return real;
}

/**
 * Resuelve qué fecha debe usar la aplicación.
 * - Si hoy es día de operación, se usa la fecha real.
 * - Si no, se usa la fecha simulada configurada o la calculada por defecto.
 * @returns {{fecha: string, real: string, diaReal: string,
 *   simulada: boolean, fechaSimulada: string, dia: string}}
 */
export function resolverFechaOperacion({
  config = {},
  programacion = [],
  hoy = new Date(),
} = {}) {
  const real = fechaISO(hoy);
  const diaReal = nombreDia(hoy);
  const operaHoy = esDiaOperacion(hoy, config);

  const guardada = config.fechaSimulada;
  const fechaSimulada =
    guardada && esDiaOperacion(guardada, config)
      ? guardada
      : fechaSimuladaPorDefecto(programacion, hoy);

  if (operaHoy) {
    return {
      fecha: real,
      real,
      diaReal,
      simulada: false,
      fechaSimulada,
      dia: diaReal,
    };
  }

  return {
    fecha: fechaSimulada,
    real,
    diaReal,
    simulada: true,
    fechaSimulada,
    dia: nombreDia(fechaSimulada),
  };
}

/**
 * Marca de tiempo en hora de Perú (-05:00) sobre la fecha de operación.
 * Así los pedidos creados en modo demostración caen en la fecha simulada.
 */
export function timestampEnFecha(fecha, ahora = new Date()) {
  const peru = new Date(ahora.getTime() - 5 * 60 * 60 * 1000);
  const hora = peru.toISOString().slice(11, 19);
  return `${fecha}T${hora}-05:00`;
}

export { inicioSemana };
