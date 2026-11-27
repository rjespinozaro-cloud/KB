/**
 * Permisos por rol.
 * Una sola fuente para saber qué rutas y acciones puede usar cada rol.
 * Las vistas no deben decidir permisos por su cuenta.
 */

export const NOMBRE_ROL = {
  administrador: "Administrador",
  cajero: "Cajero",
  mozo: "Mozo",
  bartender: "Bartender",
  atencion_barra: "Atención en barra",
  almacen: "Almacén",
};

export const RUTAS_POR_ROL = {
  administrador: ["#/admin", "#/ui", "#/test"],
  cajero: ["#/caja", "#/ui"],
  mozo: ["#/mozo", "#/ui"],
  bartender: ["#/barra", "#/ui"],
  atencion_barra: ["#/barra", "#/ui"],
  almacen: ["#/almacen", "#/ui"],
};

export const RUTA_INICIO = {
  administrador: "#/admin",
  cajero: "#/caja",
  mozo: "#/mozo",
  bartender: "#/barra",
  atencion_barra: "#/barra",
  almacen: "#/almacen",
};

const ACCIONES_POR_ROL = {
  administrador: ["*"],
  cajero: [
    "ver-cobros",
    "confirmar-cobro",
    "registrar-merma-caja",
    "confirmar-merma-barra",
    "abrir-turno",
    "cerrar-turno",
    "ver-reporte-caja",
  ],
  mozo: ["crear-pedido", "editar-pedido", "ver-pedidos-sector"],
  bartender: ["avanzar-barra", "registrar-merma-barra", "pedir-relleno"],
  atencion_barra: ["avanzar-barra", "registrar-merma-barra", "pedir-relleno"],
  almacen: [
    "ver-stock",
    "entregar-a-caja",
    "registrar-merma-almacen",
    "recibir-sobrante",
    "ver-conciliacion",
    "gestionar-solicitudes",
  ],
};

export function puedeAcceder(usuario, ruta) {
  if (!usuario) return false;
  return (RUTAS_POR_ROL[usuario.rol] || []).includes(ruta);
}

export function rutaInicio(usuario) {
  return RUTA_INICIO[usuario?.rol] || "#/login";
}

export function puede(usuario, accion) {
  if (!usuario) return false;
  const acciones = ACCIONES_POR_ROL[usuario.rol] || [];
  return acciones.includes("*") || acciones.includes(accion);
}
