/**
 * Iconos del sistema.
 * Se declaran una sola vez en el sprite SVG de index.html y se usan
 * con <svg><use href="#i-nombre"></use></svg>.
 */

const ALIAS = {
  borrador: "borrador",
  moneda: "moneda",
  tarjeta: "tarjeta",
  reloj: "reloj",
  check: "check",
  "doble-check": "doble-check",
  llama: "llama",
  campana: "campana",
  equis: "equis",
  camion: "camion",
  almacen: "almacen",
  config: "config",
  grafico: "grafico",
  lista: "lista",
  ajustes: "ajustes",
  merma: "merma",
  ver: "ver",
  pedido: "lista",
};

/**
 * Devuelve el marcado de un icono del sprite.
 * @param {string} nombre identificador sin el prefijo "i-"
 * @param {string} [clase] clase CSS adicional
 */
export function icono(nombre, clase = "") {
  const id = ALIAS[nombre] || nombre;
  return `<svg class="icono ${clase}" aria-hidden="true" focusable="false"><use href="#i-${id}"></use></svg>`;
}

export function iconoGrande(nombre, clase = "") {
  return icono(nombre, `icono--grande ${clase}`.trim());
}
