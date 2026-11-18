/**
 * Router mínimo por hash (sin dependencias).
 * Cada vista registra su HTML, un inicializador opcional y si es pública.
 * El router aplica la protección de rutas según la sesión y los permisos.
 */

import { reflejarBotones } from "./tema.js";
import { usuarioActual } from "./sesion.js";
import { puedeAcceder, rutaInicio } from "./permisos.js";

const rutas = new Map();
let contenedor = null;
let rutaPorDefecto = "#/login";
let rutaActiva = null;
let limpiarVista = null;

/**
 * @param {string} ruta por ejemplo "#/ui"
 * @param {{
 *   titulo: string,
 *   render: () => string,
 *   montar?: (raiz: HTMLElement) => (void | (() => void)),
 *   publica?: boolean
 * }} vista
 */
export function registrarRuta(ruta, vista) {
  rutas.set(ruta, vista);
}

export function rutaActual() {
  return rutaActiva;
}

export function navegar(ruta) {
  if (location.hash === ruta) {
    manejarRuta();
  } else {
    location.hash = ruta;
  }
}

function ir(ruta) {
  if (location.hash === ruta) return;
  location.hash = ruta;
}

/** Vuelve a pintar la ruta actual (por ejemplo, tras cambiar la sesión). */
export function recargarRuta() {
  manejarRuta();
}

function manejarRuta() {
  const solicitada = location.hash || rutaPorDefecto;

  // Los enlaces internos (#contenido) no son rutas: deja que el navegador
  // haga el desplazamiento y no recargues la vista.
  if (location.hash && !location.hash.startsWith("#/")) return;

  if (!rutas.has(solicitada)) {
    const usuario = usuarioActual();
    ir(usuario ? rutaInicio(usuario) : rutaPorDefecto);
    return;
  }

  const vista = rutas.get(solicitada);
  const usuario = usuarioActual();

  if (!vista.publica) {
    if (!usuario) {
      ir("#/login");
      return;
    }
    if (!puedeAcceder(usuario, solicitada)) {
      ir(rutaInicio(usuario));
      return;
    }
  } else if (solicitada === "#/login" && usuario) {
    ir(rutaInicio(usuario));
    return;
  }

  if (limpiarVista) {
    try {
      limpiarVista();
    } catch (error) {
      console.error("Error al limpiar la vista anterior.", error);
    }
    limpiarVista = null;
  }

  rutaActiva = solicitada;
  document.title = `${vista.titulo} · Kokobombo Tarapoto`;

  contenedor.innerHTML = vista.render();
  reflejarBotones();
  limpiarVista = vista.montar?.(contenedor) || null;

  // Enfoca el título de la pantalla para lectores de pantalla.
  const titulo = contenedor.querySelector("h1");
  if (titulo) {
    titulo.setAttribute("tabindex", "-1");
    titulo.focus({ preventScroll: true });
  }

  window.scrollTo({ top: 0, behavior: "auto" });
}

export function iniciarRouter({ raiz, porDefecto = "#/login" } = {}) {
  if (!raiz) throw new Error("Falta el contenedor del router");
  contenedor = raiz;
  rutaPorDefecto = porDefecto;

  if (!location.hash) {
    location.replace(`${location.pathname}${rutaPorDefecto}`);
  }

  window.addEventListener("hashchange", manejarRuta);
  manejarRuta();
}
