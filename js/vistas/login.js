/**
 * Pantalla de inicio de sesión (diseno.md §7.1).
 * Credenciales simuladas; el rol decide la pantalla de destino.
 */

import { botonTema, escaparHtml } from "../core/componentes.js";
import { icono } from "../core/iconos.js";
import { obtener } from "../core/datos.js";
import { iniciarSesion } from "../core/sesion.js";
import { NOMBRE_ROL, rutaInicio } from "../core/permisos.js";
import { navegar } from "../core/router.js";

const ORDEN_ROLES = [
  "administrador",
  "cajero",
  "mozo",
  "bartender",
  "atencion_barra",
  "almacen",
];

function listaDemo() {
  const usuarios = obtener("usuarios")
    .filter((usuario) => usuario.activo)
    .sort(
      (a, b) =>
        ORDEN_ROLES.indexOf(a.rol) - ORDEN_ROLES.indexOf(b.rol) ||
        a.nombre.localeCompare(b.nombre, "es"),
    );

  return usuarios
    .map(
      (usuario) => `
      <li>
        <button class="kb-btn kb-btn--ghost kb-btn--legacy kb-btn--block" type="button"
                data-demo-usuario="${escaparHtml(usuario.usuario)}"
                data-demo-clave="${escaparHtml(usuario.clave)}">
          <span class="fila crecer" style="justify-content: flex-start; text-align: left;">
            <strong>${escaparHtml(usuario.usuario)}</strong>
            <span>${escaparHtml(usuario.nombre)}</span>
          </span>
          <span class="etiqueta">${escaparHtml(NOMBRE_ROL[usuario.rol] || usuario.rol)}</span>
        </button>
      </li>`,
    )
    .join("");
}

export function render() {
  return `
    <div class="login">
      <div class="login__tema">${botonTema()}</div>

      <main class="login__main" id="contenido">
        <section class="login__tarjeta kb-card kb-reveal" aria-labelledby="login-titulo">
          <div class="login__marca pila">
            <img class="login__logo" src="assets/img/logo.png" alt="" width="88" height="88">
            <h1 class="login__nombre kb-title" id="login-titulo">Kokobombo</h1>
            <p class="login__lugar kb-sub">Tarapoto · Sistema de pedidos</p>
          </div>

          <form class="kb-form" id="form-login" novalidate>
            <div class="kb-field">
              <label class="kb-label" for="login-usuario">Usuario</label>
              <input class="kb-input" id="login-usuario" name="usuario"
                     type="text" autocomplete="username" autocapitalize="none"
                     spellcheck="false" placeholder="Ej. mozo1" required>
            </div>

            <div class="kb-field">
              <label class="kb-label" for="login-clave">Contraseña</label>
              <input class="kb-input" id="login-clave" name="clave"
                     type="password" autocomplete="current-password"
                     placeholder="Tu contraseña" required>
            </div>

            <p class="kb-error" id="login-error" role="alert" hidden></p>

            <button class="kb-btn kb-btn--primary kb-btn--block kb-btn--lg" type="submit">
              ${icono("candado")} Entrar
            </button>
          </form>

          <details class="login__demo">
            <summary>Usuarios de demostración</summary>
            <p class="kb-hint">Todos usan la clave <strong>1234</strong>. Elige uno para completar el formulario.</p>
            <ul class="pila" style="gap: var(--e-1);">${listaDemo()}</ul>
          </details>
        </section>

        <p class="login__pie texto-muted texto-centro" style="font-size: var(--texto-xs);">Prototipo front-end · datos simulados</p>
      </main>
    </div>`;
}

export function montar(raiz) {
  const formulario = raiz.querySelector("#form-login");
  const campoUsuario = raiz.querySelector("#login-usuario");
  const campoClave = raiz.querySelector("#login-clave");
  const error = raiz.querySelector("#login-error");

  const limpiarError = () => {
    error.hidden = true;
    error.textContent = "";
    campoUsuario.removeAttribute("aria-invalid");
    campoClave.removeAttribute("aria-invalid");
  };

  const mostrarError = (mensaje) => {
    error.textContent = mensaje;
    error.hidden = false;
    campoUsuario.setAttribute("aria-invalid", "true");
    campoClave.setAttribute("aria-invalid", "true");
    campoClave.focus();
    campoClave.select();
  };

  campoUsuario.addEventListener("input", limpiarError);
  campoClave.addEventListener("input", limpiarError);

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limpiarError();

    const submitBtn = formulario.querySelector("button[type='submit']");
    submitBtn.disabled = true;
    submitBtn.textContent = "Entrando...";

    try {
      const resultado = await iniciarSesion(campoUsuario.value, campoClave.value);
      if (!resultado.ok) {
        mostrarError(resultado.mensaje);
        return;
      }

      navegar(rutaInicio(resultado.usuario));
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `${icono("candado")} Entrar`;
    }
  });

  raiz.querySelectorAll("[data-demo-usuario]").forEach((boton) => {
    boton.addEventListener("click", () => {
      campoUsuario.value = boton.dataset.demoUsuario;
      campoClave.value = boton.dataset.demoClave;
      limpiarError();
      formulario.querySelector("button[type='submit']").focus();
    });
  });
}
