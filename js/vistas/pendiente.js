/**
 * Vista provisional para las secciones que se construyen en fases
 * posteriores. Evita rutas muertas sin adelantar funcionalidad.
 */

import { icono } from "../core/iconos.js";
import { cabeceraApp } from "../core/componentes.js";
import { contextoOperacion } from "../core/operacion.js";
import { capitalizar, formatearFechaDia, formatearFechaSinDia } from "../core/formatos.js";

export function vistaPendiente({ titulo, fase, descripcion, usuario = null }) {
  const op = contextoOperacion();
  return `
    ${cabeceraApp(titulo, usuario)}
    <div class="app kb-app">
      <main class="contenido pendiente" id="contenido">
        <div class="kb-card kb-card--tarjeta pendiente__tarjeta">
          <div class="pendiente__icono">${icono("llama")}</div>
          <h1 class="contenido__titulo kb-title">${titulo}</h1>
          <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
          <p class="kb-sub">${descripcion}</p>
          <p class="seccion__nota">Disponible en ${fase}.</p>
          <div class="pendiente__acciones">
            <a class="kb-btn kb-btn--primary kb-btn--legacy" href="#/ui">Ver catálogo de componentes</a>
          </div>
        </div>
      </main>
    </div>`;
}
