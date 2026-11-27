/**
 * Configuración y capacidad de las barras.
 *
 * Cada barra define cuántas cajas puede atender y cuánto personal de cada
 * tipo admite. Estas reglas se usan al guardar una barra y al asignarle
 * usuarios o cajas desde Administración.
 *
 * Reglas puras: reciben colecciones y devuelven un resultado; las vistas solo
 * muestran el mensaje.
 */

const ROLES_BARRA = ["bartender", "atencion_barra"];

const ROLES_POR_TIPO = {
  bartender: ["bartender"],
  atencion_barra: ["atencion_barra"],
  mixta: ["bartender", "atencion_barra"],
};

/** Roles que puede atender una barra según su tipo. */
export function rolesPermitidos(barra = {}) {
  return ROLES_POR_TIPO[barra.tipo] || ROLES_BARRA;
}

/** Límites efectivos de una barra, con compatibilidad para `personalBarra`. */
export function limitesBarra(barra = {}) {
  return {
    cajasMax: Number(barra.cajasMax ?? 1),
    atencionMax: Number(barra.personalAtencion ?? 0),
    bartenderMax: Number(barra.maxBartender ?? barra.personalBarra ?? 0),
  };
}

/** Personal activo asignado a una barra, separado por rol. */
export function personalAsignado(barraId, usuarios = [], { excluirUsuarioId = null } = {}) {
  const activos = usuarios.filter(
    (usuario) => usuario
      && usuario.activo !== false
      && usuario.barraId === barraId
      && usuario.id !== excluirUsuarioId,
  );
  return {
    bartenders: activos.filter((usuario) => usuario.rol === "bartender").length,
    atencion: activos.filter((usuario) => usuario.rol === "atencion_barra").length,
    total: activos.length,
  };
}

/** Cajas asignadas a una barra (formato nuevo y legado). */
export function cajasAsignadas(barraId, cajas = [], { excluirCajaId = null } = {}) {
  return cajas.filter((caja) => {
    if (!caja || caja.id === excluirCajaId) return false;
    const ids = Array.isArray(caja.barraIds) && caja.barraIds.length
      ? caja.barraIds
      : (caja.barraId ? [caja.barraId] : []);
    return ids.includes(barraId);
  });
}

/**
 * Valida asignar un usuario de barra a una barra.
 * @returns {{valida: boolean, motivo: string}}
 */
export function validarPersonalBarra({
  barra,
  rol,
  usuarios = [],
  excluirUsuarioId = null,
} = {}) {
  if (!barra) return { valida: false, motivo: "La barra seleccionada no existe." };
  if (!ROLES_BARRA.includes(rol)) {
    return { valida: false, motivo: "El rol no corresponde a personal de barra." };
  }
  if (!rolesPermitidos(barra).includes(rol)) {
    return {
      valida: false,
      motivo: `${barra.nombre || "La barra"} es de tipo ${barra.tipo === "bartender" ? "solo bartender" : barra.tipo === "atencion_barra" ? "solo atención en barra" : "mixta"} y no admite ese rol.`,
    };
  }

  const limites = limitesBarra(barra);
  const actual = personalAsignado(barra.id, usuarios, { excluirUsuarioId });

  if (rol === "bartender") {
    if (limites.bartenderMax <= 0) {
      return { valida: false, motivo: `${barra.nombre || "La barra"} no admite bartenders.` };
    }
    if (actual.bartenders >= limites.bartenderMax) {
      return {
        valida: false,
        motivo: `${barra.nombre || "La barra"} ya tiene ${actual.bartenders}/${limites.bartenderMax} bartenders.`,
      };
    }
  }

  if (rol === "atencion_barra") {
    if (limites.atencionMax <= 0) {
      return { valida: false, motivo: `${barra.nombre || "La barra"} no admite atención en barra.` };
    }
    if (actual.atencion >= limites.atencionMax) {
      return {
        valida: false,
        motivo: `${barra.nombre || "La barra"} ya tiene ${actual.atencion}/${limites.atencionMax} personas de atención.`,
      };
    }
  }

  return { valida: true, motivo: "" };
}

/**
 * Valida asignar una caja a una barra.
 * @returns {{valida: boolean, motivo: string}}
 */
export function validarCajaBarra({
  barra,
  cajas = [],
  excluirCajaId = null,
} = {}) {
  if (!barra) return { valida: false, motivo: "La barra seleccionada no existe." };
  const { cajasMax } = limitesBarra(barra);
  if (!Number.isInteger(cajasMax) || cajasMax < 1) {
    return { valida: false, motivo: "La barra debe permitir al menos una caja." };
  }
  const actuales = cajasAsignadas(barra.id, cajas, { excluirCajaId }).length;
  if (actuales >= cajasMax) {
    return {
      valida: false,
      motivo: `${barra.nombre || "La barra"} ya tiene ${actuales}/${cajasMax} cajas disponibles.`,
    };
  }
  return { valida: true, motivo: "" };
}

/**
 * Valida la lista de miembros de una barra al guardar su configuración.
 * @returns {{valida: boolean, motivo: string}}
 */
export function validarMiembrosBarra({ barra, usuarios = [], miembros = [] } = {}) {
  if (!barra) return { valida: false, motivo: "La barra no existe." };
  const seleccionados = usuarios.filter(
    (usuario) => miembros.includes(usuario.id) && usuario.activo !== false,
  );
  const invalidos = seleccionados.filter((usuario) => !ROLES_BARRA.includes(usuario.rol));
  if (invalidos.length) {
    return { valida: false, motivo: "Solo se pueden asignar bartenders o personal de atención." };
  }
  const permitidos = rolesPermitidos(barra);
  const fueraDeTipo = seleccionados.filter((usuario) => !permitidos.includes(usuario.rol));
  if (fueraDeTipo.length) {
    return {
      valida: false,
      motivo: `${barra.nombre || "La barra"} no admite ${fueraDeTipo[0].rol === "bartender" ? "bartenders" : "atención en barra"} por su tipo.`,
    };
  }

  const limites = limitesBarra(barra);
  const bartenders = seleccionados.filter((usuario) => usuario.rol === "bartender").length;
  const atencion = seleccionados.filter((usuario) => usuario.rol === "atencion_barra").length;

  if (bartenders > limites.bartenderMax) {
    return {
      valida: false,
      motivo: `La barra admite máximo ${limites.bartenderMax} bartenders y se seleccionaron ${bartenders}.`,
    };
  }
  if (atencion > limites.atencionMax) {
    return {
      valida: false,
      motivo: `La barra admite máximo ${limites.atencionMax} personas de atención y se seleccionaron ${atencion}.`,
    };
  }
  if (bartenders + atencion > 20) {
    return { valida: false, motivo: "El aforo de la barra no puede superar 20 personas." };
  }

  return { valida: true, motivo: "" };
}
