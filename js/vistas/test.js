/**
 * Página de pruebas de reglas (#/test, solo administrador).
 * Ejecuta los casos de js/reglas/pruebas.js y muestra el resultado.
 */

import { cabeceraApp, escaparHtml } from "../core/componentes.js";
import { icono } from "../core/iconos.js";
import { usuarioActual } from "../core/sesion.js";
import { ejecutarPruebas } from "../reglas/pruebas.js";
import { contextoOperacion } from "../core/operacion.js";
import { capitalizar, formatearFechaDia, formatearFechaSinDia } from "../core/formatos.js";

function estadoPrueba(pasa) {
  return pasa
    ? `<span class="prueba__estado prueba__estado--pasa">${icono("check")} Pasa</span>`
    : `<span class="prueba__estado prueba__estado--falla">${icono("alerta")} Falla</span>`;
}

function identificador(texto) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function marcadoResultados({ suites, resumen }) {
  const porcentaje = resumen.total
    ? Math.round((resumen.pasan / resumen.total) * 100)
    : 0;

  const suitesHtml = suites
    .map((suite) => {
      const pasan = suite.casos.filter((caso) => caso.pasa).length;
      const casos = suite.casos
        .map(
          (caso) => `
          <li class="prueba ${caso.pasa ? "prueba--pasa" : "prueba--falla"}">
            <div class="prueba__cabecera">
              <h3>${escaparHtml(caso.nombre)}</h3>
              ${estadoPrueba(caso.pasa)}
            </div>
            <div class="prueba__detalle">
              <p><span>Esperado</span> ${escaparHtml(caso.esperado)}</p>
              <p><span>Obtenido</span> ${escaparHtml(caso.actual)}</p>
            </div>
          </li>`,
        )
        .join("");

      return `
        <section class="pruebas__suite kb-card" aria-labelledby="suite-${identificador(suite.nombre)}">
          <div class="pruebas__suite-cabecera">
            <h2 id="suite-${identificador(suite.nombre)}">${escaparHtml(suite.nombre)}</h2>
            <span class="etiqueta">${pasan}/${suite.casos.length} casos</span>
          </div>
          <ul class="pruebas__lista">${casos}</ul>
        </section>`;
    })
    .join("");

  return `
    <div class="pruebas__resumen kb-card" role="status" aria-live="polite">
      <div class="dato-clave dato-clave--total">
        <strong>${resumen.total}</strong><span>Casos ejecutados</span>
      </div>
      <div class="dato-clave dato-clave--pasa">
        <strong>${resumen.pasan}</strong><span>Pasan</span>
      </div>
      <div class="dato-clave dato-clave--falla">
        <strong>${resumen.fallan}</strong><span>Fallan</span>
      </div>
      <div class="dato-clave">
        <strong>${porcentaje}%</strong><span>Cumplimiento</span>
      </div>
    </div>

    <div class="pruebas__barra">
      <p class="texto-muted" id="pruebas-hora">
        Ejecutado a las ${new Date().toLocaleTimeString("es-PE")}.
      </p>
      ${
        resumen.fallan === 0
          ? `<span class="prueba__estado prueba__estado--pasa">${icono("doble-check")} Todas las reglas pasan</span>`
          : `<span class="prueba__estado prueba__estado--falla">${icono("alerta")} Hay reglas por corregir</span>`
      }
    </div>

    ${suitesHtml}`;
}

export function render() {
  const op = contextoOperacion();
  const resultado = ejecutarPruebas();

  return `
    ${cabeceraApp("Pruebas de reglas", usuarioActual())}
    <div class="app kb-app">
      <main class="contenido" id="contenido">
        <div class="contenido__cabeza pruebas__entrada">
          <div>
            <h1 class="contenido__titulo kb-title">Pruebas de reglas</h1>
            <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
            <p class="contenido__bajada kb-sub">
              Casos automáticos de la Fase 2: estados, enrutamiento por caja,
              montos, edición, ranking, programación, mermas y conciliación.
              Ninguna regla vive en las vistas.
            </p>
          </div>
          <button class="btn btn--primario" type="button" data-repetir-pruebas>
            ${icono("reloj")} Volver a ejecutar
          </button>
        </div>

        <div id="resultados-pruebas" class="pruebas" aria-live="polite" tabindex="-1">
          ${marcadoResultados(resultado)}
        </div>
      </main>
    </div>`;
}

export function montar(raiz) {
  const contenedor = raiz.querySelector("#resultados-pruebas");
  const boton = raiz.querySelector("[data-repetir-pruebas]");

  boton?.addEventListener("click", () => {
    boton.disabled = true;
    try {
      contenedor.innerHTML = marcadoResultados(ejecutarPruebas());
      contenedor.focus?.();
    } finally {
      boton.disabled = false;
    }
  });
}
