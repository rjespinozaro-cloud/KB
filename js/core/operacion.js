/**
 * Contexto de operación compartido por las vistas.
 * Traduce la fecha real y la configuración de demostración a la fecha que
 * debe usar la aplicación. No contiene reglas propias: delega en /js/reglas.
 */

import { obtener } from "./datos.js";
import {
  fechasProgramadas,
  resolverFechaOperacion,
} from "../reglas/fechas.js";

export function contextoOperacion(hoy = new Date()) {
  return resolverFechaOperacion({
    config: obtener("config"),
    programacion: obtener("programacion"),
    hoy,
  });
}

export function fechasDisponiblesDemo() {
  return fechasProgramadas(obtener("programacion"));
}
