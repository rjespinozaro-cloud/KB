/**
 * Punto de entrada de la aplicación.
 * Fase 1: datos, sesión, permisos, login y rutas protegidas.
 *
 * Las vistas se importan de forma dinámica (por ruta) para que una
 * vista con errores no rompa la carga de toda la aplicación.
 */

import { iniciarTema } from "./core/tema.js";
import { iniciarComponentes, aviso } from "./core/componentes.js";
import { iniciarDatos, alCambiarDatos } from "./core/datos.js";
import { iniciarRouter, registrarRuta, navegar } from "./core/router.js";
import {
  usuarioActual,
  cerrarSesion,
  alCambiarSesion,
} from "./core/sesion.js";
import { rutaInicio } from "./core/permisos.js";
import { vistaPendiente } from "./vistas/pendiente.js";

const VISTAS = {
  login: "./vistas/login.js",
  ui: "./vistas/ui.js",
  test: "./vistas/test.js",
  mozo: "./vistas/mozo.js",
  caja: "./vistas/caja.js",
  barra: "./vistas/barra.js",
  admin: "./vistas/admin.js",
  almacen: "./vistas/almacen.js",
};

async function cargarVista(clave) {
  const modulo = await import(VISTAS[clave]);
  return { render: modulo.render, montar: modulo.montar };
}

async function arrancar() {
  try {
    await iniciarDatos();
  } catch (error) {
    console.error(error);
    document.getElementById("app").innerHTML = `
      <main class="contenido">
        <div class="tarjeta">
          <div class="tarjeta__cuerpo pila">
            <h1>No se pudieron cargar los datos</h1>
            <p class="texto-muted">Sirve el proyecto por HTTP desde /srv/http/KB/ y verifica que la carpeta <code>data/</code> exista.</p>
            <p class="texto-muted">${String(error.message || error)}</p>
          </div>
        </div>
      </main>`;
    return;
  }

  iniciarTema();
  iniciarComponentes();

  const login = await cargarVista("login");
  registrarRuta("#/login", {
    titulo: "Iniciar sesión",
    publica: true,
    render: login.render,
    montar: login.montar,
  });

  const ui = await cargarVista("ui");
  registrarRuta("#/ui", {
    titulo: "Catálogo de componentes",
    publica: true,
    render: ui.render,
    montar: ui.montar,
  });

  const test = await cargarVista("test");
  registrarRuta("#/test", {
    titulo: "Pruebas de reglas",
    publica: false,
    render: test.render,
    montar: test.montar,
  });

  const mozo = await cargarVista("mozo");
  registrarRuta("#/mozo", {
    titulo: "Mozo",
    render: mozo.render,
    montar: mozo.montar,
  });

  const caja = await cargarVista("caja");
  registrarRuta("#/caja", {
    titulo: "Caja",
    publica: false,
    render: caja.render,
    montar: caja.montar,
  });

  const barra = await cargarVista("barra");
  registrarRuta("#/barra", {
    titulo: "Barra",
    publica: false,
    render: barra.render,
    montar: barra.montar,
  });

  const admin = await cargarVista("admin");
  registrarRuta("#/admin", {
    titulo: "Administrador",
    publica: false,
    render: admin.render,
    montar: admin.montar,
  });

  const almacen = await cargarVista("almacen");
  registrarRuta("#/almacen", {
    titulo: "Almacén",
    publica: false,
    render: almacen.render,
    montar: almacen.montar,
  });

  // Cierre de sesión desde cualquier cabecera.
  document.addEventListener("click", (evento) => {
    if (!evento.target.closest("[data-accion='cerrar-sesion']")) return;
    if (!usuarioActual()) return;
    cerrarSesion();
    aviso("Sesión cerrada.", { tipo: "info" });
  });

  // Si la sesión cambia (login, logout u otra pestaña), ajusta la ruta.
  alCambiarSesion((usuario) => {
    if (!usuario) {
      if (location.hash !== "#/login") navegar("#/login");
      return;
    }
    if (location.hash === "#/login") {
      navegar(rutaInicio(usuario));
    }
  });

  // Si un cambio de datos desactiva al usuario, se cierra la sesión.
  alCambiarDatos(() => {
    if (!usuarioActual() && location.hash !== "#/login") navegar("#/login");
  });

  iniciarRouter({ raiz: document.getElementById("app"), porDefecto: "#/login" });
}

arrancar();
