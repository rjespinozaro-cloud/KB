/**
 * Tema claro/oscuro.
 *
 * Reglas (diseno.md §2 y supuesto 5 del prompt maestro):
 * - Primera visita: se sigue la preferencia del dispositivo y se guarda.
 * - Después: manda la elección guardada (interruptor manual).
 * - El tema se aplica antes del primer pintado desde index.html para
 *   evitar el parpadeo; este módulo sincroniza botones y otras pestañas.
 */

export const CLAVE_TEMA = "kokobombo:tema";
const CANAL = "kokobombo:tema";

let canal = null;

function temaDelDispositivo() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "oscuro"
    : "claro";
}

function leerGuardado() {
  try {
    const valor = localStorage.getItem(CLAVE_TEMA);
    return valor === "claro" || valor === "oscuro" ? valor : null;
  } catch {
    return null;
  }
}

export function temaActual() {
  return document.documentElement.dataset.tema === "oscuro"
    ? "oscuro"
    : "claro";
}

export function reflejarBotones() {
  const oscuro = temaActual() === "oscuro";
  document.querySelectorAll("[data-accion='alternar-tema']").forEach((boton) => {
    boton.setAttribute("aria-pressed", String(oscuro));
    boton.setAttribute(
      "aria-label",
      oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro",
    );
    boton.title = oscuro ? "Modo claro" : "Modo oscuro";
  });
}

/**
 * Aplica un tema al documento.
 * @param {"claro"|"oscuro"} tema
 * @param {{persistir?: boolean}} [opciones]
 */
export function aplicarTema(tema, { persistir = true } = {}) {
  const valor = tema === "oscuro" ? "oscuro" : "claro";
  document.documentElement.dataset.tema = valor;
  document.documentElement.style.colorScheme = valor;

  if (persistir) {
    try {
      localStorage.setItem(CLAVE_TEMA, valor);
    } catch {
      /* almacenamiento no disponible: el tema sigue funcionando en la sesión */
    }
  }

  reflejarBotones();
}

export function alternarTema() {
  const nuevo = temaActual() === "oscuro" ? "claro" : "oscuro";
  aplicarTema(nuevo);
  canal?.postMessage(nuevo);
  return nuevo;
}

export function iniciarTema() {
  const guardado = leerGuardado();
  aplicarTema(guardado || temaDelDispositivo(), { persistir: !guardado });

  // Delegación: funciona con botones creados después de iniciar.
  document.addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-accion='alternar-tema']");
    if (boton) alternarTema();
  });

  // Sincronización entre pestañas.
  try {
    canal = new BroadcastChannel(CANAL);
    canal.addEventListener("message", (evento) => {
      if (evento.data === "claro" || evento.data === "oscuro") {
        aplicarTema(evento.data, { persistir: false });
      }
    });
  } catch {
    canal = null;
  }

  window.addEventListener("storage", (evento) => {
    if (evento.key !== CLAVE_TEMA) return;
    if (evento.newValue === "claro" || evento.newValue === "oscuro") {
      aplicarTema(evento.newValue, { persistir: false });
    }
  });
}
