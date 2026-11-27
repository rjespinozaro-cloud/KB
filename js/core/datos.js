/**
 * Capa de datos del sistema.
 *
 * - Los datos semilla viven en /data/*.json.
 * - El navegador guarda una copia en localStorage.
 * - "Restablecer datos de demostración" vuelve al JSON original.
 * - Los cambios se sincronizan entre pestañas con BroadcastChannel y,
 *   como respaldo, con el evento "storage".
 */

// Sube de versión cuando cambia la forma de los datos: así se descarta el
// guardado viejo del navegador en lugar de romper las vistas.
export const ESQUEMA_DATOS = 5;
const CLAVE = "kokobombo:datos";
const CANAL = "kokobombo:datos";

export const COLECCIONES = [
  "config",
  "usuarios",
  "sectores",
  "mesas",
  "categorias",
  "productos",
  "cajas",
  "barras",
  "programacion",
  "turnos",
  "inventario",
  "pedidos",
  "subpedidos",
  "cobros",
  "ajustes",
  "mermas",
  "movimientosAlmacen",
  "solicitudesAlmacen",
];

let datos = null;
let semilla = null;
let canal = null;
const oyentes = new Set();

async function leerSemilla() {
  const pares = await Promise.all(
    COLECCIONES.map(async (nombre) => {
      const respuesta = await fetch(`data/${nombre}.json`, { cache: "no-store" });
      if (!respuesta.ok) {
        throw new Error(`No se pudo cargar data/${nombre}.json (${respuesta.status})`);
      }
      return [nombre, await respuesta.json()];
    }),
  );
  return Object.fromEntries(pares);
}

function leerGuardado() {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (!crudo) return null;
    const sobre = JSON.parse(crudo);
    if (sobre?.esquema !== ESQUEMA_DATOS || !sobre.datos) return null;
    return sobre;
  } catch {
    return null;
  }
}

function persistir() {
  try {
    localStorage.setItem(
      CLAVE,
      JSON.stringify({ esquema: ESQUEMA_DATOS, guardadoEn: new Date().toISOString(), datos }),
    );
    return true;
  } catch (error) {
    console.error("No se pudieron guardar los datos en el navegador.", error);
    return false;
  }
}

function notificar() {
  // Copia defensiva: un oyente puede desuscribirse o suscribirse (por ejemplo,
  // al recargar la vista) mientras notificamos. Recorrer el Set en vivo
  // provocaría un bucle infinito.
  [...oyentes].forEach((oyente) => {
    try {
      oyente(datos);
    } catch (error) {
      console.error("Error en un oyente de datos.", error);
    }
  });
}

function avisarOtrasPestanas() {
  canal?.postMessage({ tipo: "cambio", origen: Date.now() });
}

function recargarDesdeAlmacen() {
  const sobre = leerGuardado();
  if (!sobre) return;
  datos = sobre.datos;
  notificar();
}

/**
 * Carga los datos guardados o, si no existen, la semilla JSON.
 * Debe ejecutarse antes de iniciar el router.
 */
export async function iniciarDatos() {
  semilla = await leerSemilla();
  const guardado = leerGuardado();

  if (guardado) {
    datos = guardado.datos;
  } else {
    datos = structuredClone(semilla);
    persistir();
  }

  try {
    canal = new BroadcastChannel(CANAL);
    canal.addEventListener("message", (evento) => {
      if (evento.data?.tipo === "cambio") recargarDesdeAlmacen();
    });
  } catch {
    canal = null;
  }

  window.addEventListener("storage", (evento) => {
    if (evento.key === CLAVE) recargarDesdeAlmacen();
  });

  return datos;
}

/** Devuelve la colección completa de datos (solo lectura). */
export function obtenerDatos() {
  if (!datos) throw new Error("La capa de datos no se ha iniciado.");
  return datos;
}

/** Devuelve una colección por nombre. */
export function obtener(nombre) {
  if (!datos) throw new Error("La capa de datos no se ha iniciado.");
  return datos[nombre];
}

/** Reemplaza una colección completa y sincroniza. */
export function guardarColeccion(nombre, valor) {
  if (!COLECCIONES.includes(nombre)) {
    throw new Error(`Colección desconocida: ${nombre}`);
  }
  datos[nombre] = valor;
  persistir();
  notificar();
  avisarOtrasPestanas();
}

/** Modifica una colección con una función y sincroniza. */
export function actualizarColeccion(nombre, mutador) {
  if (!COLECCIONES.includes(nombre)) {
    throw new Error(`Colección desconocida: ${nombre}`);
  }
  const resultado = mutador(datos[nombre]);
  if (resultado !== undefined) datos[nombre] = resultado;
  persistir();
  notificar();
  avisarOtrasPestanas();
  return datos[nombre];
}

/**
 * Aplica varios cambios como una sola operación atómica: persiste y avisa una vez.
 * Útil para crear/editar pedidos que tocan pedidos, subpedidos, mesas y ajustes.
 * Usa structuredClone para aislar mutaciones y garantizar rollback real en caso de error.
 * @param {(datos: Object) => void} mutador
 */
export function transaccion(mutador) {
  if (!datos) throw new Error("La capa de datos no se ha iniciado.");
  // Copia profunda para aislar cambios: si el mutador falla, datos original queda intacto (rollback real)
  const snapshot = structuredClone(datos);
  try {
    mutador(snapshot);
    // Commit atómico: solo si mutador termina sin error
    datos = snapshot;
  } catch (error) {
    // Rollback automático: datos no cambió
    console.error("Error en transacción, cambios revertidos.", error);
    throw error;
  }
  persistir();
  notificar();
  avisarOtrasPestanas();
  return datos;
}

/** Vuelve a los JSON originales de demostración. */
export function restablecerDatos() {
  if (!semilla) throw new Error("La semilla de datos no está cargada.");
  datos = structuredClone(semilla);
  persistir();
  notificar();
  avisarOtrasPestanas();
  return datos;
}

/** Se suscribe a cambios locales o de otras pestañas. Devuelve la baja. */
export function alCambiarDatos(oyente) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

/** Identificador corto y legible para registros nuevos (crypto-safe). */
export function nuevoId(prefijo) {
  const timestamp = Date.now().toString(36);
  const random = crypto.getRandomValues(new Uint32Array(2))
    .reduce((a, b) => a + b.toString(36), "");
  return `${prefijo}-${timestamp}-${random}`;
}
