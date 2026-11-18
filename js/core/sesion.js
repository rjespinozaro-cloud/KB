/**
 * Sesión simulada (sin seguridad real).
 *
 * Cada pestaña tiene su propia sesión en sessionStorage: se puede abrir
 * mozo, caja, barra y administrador a la vez en pestañas distintas sin que
 * se pisen. Los datos del sistema siguen compartidos en localStorage.
 *
 * Las contraseñas se almacenan como hash SHA-256 con salt (no en texto plano).
 * Ver usuarios.json: campos `claveHash` y `salt` en lugar de `clave`.
 */

import { obtener } from "./datos.js";

const CLAVE = "kokobombo:sesion";

const oyentes = new Set();

// Respaldo en memoria para navegadores que bloquean sessionStorage.
let memoria = null;

function leerSesion() {
  try {
    const crudo = sessionStorage.getItem(CLAVE);
    if (!crudo) return null;
    const sesion = JSON.parse(crudo);
    return sesion?.usuarioId ? sesion : null;
  } catch {
    return memoria;
  }
}

function guardarSesion(usuarioId) {
  const sesion = { usuarioId, iniciadoEn: new Date().toISOString() };
  memoria = sesion;
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(sesion));
  } catch {
    /* la sesión vive solo en memoria durante esta pestaña */
  }
}

function notificar() {
  const usuario = usuarioActual();
  oyentes.forEach((oyente) => {
    try {
      oyente(usuario);
    } catch (error) {
      console.error("Error en un oyente de sesión.", error);
    }
  });
}

function borrarSesion() {
  memoria = null;
  try {
    sessionStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento: ya se limpió la memoria */
  }
}

/**
 * Devuelve el usuario activo o null. Si el usuario fue desactivado o
 * eliminado, la sesión de ESTA pestaña se cierra automáticamente.
 */
export function usuarioActual() {
  const sesion = leerSesion();
  if (!sesion) return null;

  const usuario = obtener("usuarios").find((u) => u.id === sesion.usuarioId);
  if (!usuario || !usuario.activo) {
    borrarSesion();
    notificar();
    return null;
  }
  return usuario;
}

/**
 * Genera un salt aleatorio para hash de contraseña.
 */
function generarSalt() {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Calcula hash SHA-256 de (contraseña + salt).
 * @returns {Promise<string>} Hash en hexadecimal
 */
async function hashClave(contrasena, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(contrasena + salt);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Verifica una contraseña contra su hash almacenado.
 * @returns {Promise<boolean>}
 */
async function verificarClave(contrasena, usuario) {
  // Migración automática: si el usuario aún tiene `clave` en texto plano,
  // la hasheamos en el primer login y actualizamos el usuario.
  if (usuario.clave && !usuario.claveHash) {
    const salt = generarSalt();
    const claveHash = await hashClave(usuario.clave, salt);
    // Actualizar en datos (la vista de admin o reinicio persistirá)
    const { actualizarColeccion } = await import("./datos.js");
    actualizarColeccion("usuarios", (lista) =>
      lista.map((u) =>
        u.id === usuario.id ? { ...u, claveHash, salt, clave: undefined } : u
      ),
    );
    return true;
  }
  if (!usuario.claveHash || !usuario.salt) return false;
  const hash = await hashClave(contrasena, usuario.salt);
  return hash === usuario.claveHash;
}

/**
 * Inicia sesión con credenciales (hash SHA-256 + salt).
 * @returns {{ok: true, usuario: object} | {ok: false, codigo: string, mensaje: string}}
 */
export async function iniciarSesion(usuarioTexto, clave) {
  const usuario = String(usuarioTexto || "").trim().toLowerCase();
  const contrasena = String(clave || "");

  if (!usuario || !contrasena) {
    return {
      ok: false,
      codigo: "vacio",
      mensaje: "Ingresa tu usuario y tu contraseña.",
    };
  }

  const encontrado = obtener("usuarios").find(
    (u) => u.usuario.toLowerCase() === usuario,
  );

  if (!encontrado) {
    return {
      ok: false,
      codigo: "credenciales",
      mensaje: "Usuario o contraseña incorrectos.",
    };
  }

  const claveValida = await verificarClave(contrasena, encontrado);
  if (!claveValida) {
    return {
      ok: false,
      codigo: "credenciales",
      mensaje: "Usuario o contraseña incorrectos.",
    };
  }

  if (!encontrado.activo) {
    return {
      ok: false,
      codigo: "inactivo",
      mensaje: "Este usuario está desactivado. Consulta con el administrador.",
    };
  }

  guardarSesion(encontrado.id);
  notificar();
  return { ok: true, usuario: encontrado };
}

export function cerrarSesion() {
  if (!leerSesion()) return;
  borrarSesion();
  notificar();
}

/**
 * Escucha cambios de sesión dentro de esta pestaña (login y logout).
 * No hay sincronización de sesión entre pestañas a propósito.
 */
export function alCambiarSesion(oyente) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}
