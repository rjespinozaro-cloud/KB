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
    ? `<span class="kb-test-status kb-test-status--pass">${icono("check")} Pasa</span>`
    : `<span class="kb-test-status kb-test-status--fail">${icono("alerta")} Falla</span>`;
}

function identificador(texto) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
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
          <li class="kb-test-case ${caso.pasa ? "kb-test-case--pass" : "kb-test-case--fail"}">
            <div class="kb-test-case__header">
              <h3>${escaparHtml(caso.nombre)}</h3>
              ${estadoPrueba(caso.pasa)}
            </div>
            <div class="kb-test-case__detail">
              <p><span>Esperado</span> ${escaparHtml(caso.esperado)}</p>
              <p><span>Obtenido</span> ${escaparHtml(caso.actual)}</p>
            </div>
          </li>`,
        )
        .join("");

      return `
        <section class="kb-test-suite kb-card" aria-labelledby="suite-${identificador(suite.nombre)}">
          <div class="kb-test-suite__header">
            <h2 id="suite-${identificador(suite.nombre)}">${escaparHtml(suite.nombre)}</h2>
            <span class="etiqueta">${pasan}/${suite.casos.length} casos</span>
          </div>
          <ul class="kb-test-list">${casos}</ul>
        </section>`;
    })
    .join("");

  return `
    <div class="kb-test-summary kb-card" role="status" aria-live="polite">
      <div class="kb-kpi" data-tono="primary">
        <span class="kb-kpi__value">${resumen.total}</span>
        <span class="kb-kpi__label">Casos ejecutados</span>
      </div>
      <div class="kb-kpi" data-tono="success">
        <span class="kb-kpi__value">${resumen.pasan}</span>
        <span class="kb-kpi__label">Pasan</span>
      </div>
      <div class="kb-kpi" data-tono="danger">
        <span class="kb-kpi__value">${resumen.fallan}</span>
        <span class="kb-kpi__label">Fallan</span>
      </div>
      <div class="kb-kpi" data-tono="gold">
        <span class="kb-kpi__value">${porcentaje}%</span>
        <span class="kb-kpi__label">Cumplimiento</span>
      </div>
    </div>

    <div class="kb-test-bar">
      <p class="texto-muted" id="pruebas-hora">
        Ejecutado a las ${new Date().toLocaleTimeString("es-PE")}.
      </p>
      ${
        resumen.fallan === 0
          ? `<span class="kb-test-status kb-test-status--pass">${icono("doble-check")} Todas las reglas pasan</span>`
          : `<span class="kb-test-status kb-test-status--fail">${icono("alerta")} Hay reglas por corregir</span>`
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
        <div class="kb-test-header">
          <div>
            <h1 class="kb-title">Pruebas de reglas</h1>
            <p class="kb-fecha"><strong>${capitalizar(formatearFechaDia(op.fecha))}</strong> ${formatearFechaSinDia(op.fecha)}</p>
            <p class="kb-sub">
              Casos automáticos de la Fase 2: estados, enrutamiento por caja,
              montos, edición, ranking, programación, mermas y conciliación.
              Ninguna regla vive en las vistas.
            </p>
          </div>
          <button class="kb-btn kb-btn--primary" type="button" data-repetir-pruebas>
            ${icono("reloj")} Volver a ejecutar
          </button>
        </div>

        <div id="resultados-pruebas" class="kb-test-results" aria-live="polite" tabindex="-1">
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