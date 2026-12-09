/**
 * Cálculo de los movimientos de una nueva distribución del mapa (sin acceso a la base de datos).
 * El servidor lo usa para validar y clasificar los cambios; la base de datos vuelve a
 * garantizar la integridad con índices únicos parciales y triggers.
 */
export type TipoMovimiento = "ASIGNACION" | "TRASLADO" | "INTERCAMBIO" | "RETIRO";
export type CambioDistribucion = { estacionId: string; posicionId: string | null };
export type Movimiento = { estacionId: string; desde: string | null; hacia: string | null; tipo: TipoMovimiento };

export type ResultadoCalculo = { ok: true; movimientos: Movimiento[] } | { ok: false; error: string };

/**
 * @param actual posición vigente de cada equipo (null = sin ubicación)
 * @param cambios posición final deseada de los equipos que cambian
 */
export function calcularMovimientos(actual: ReadonlyMap<string, string | null>, cambios: CambioDistribucion[]): ResultadoCalculo {
  const final = new Map(actual);
  const vistos = new Set<string>();
  for (const c of cambios) {
    if (!actual.has(c.estacionId)) return { ok: false, error: "Uno de los equipos no pertenece al laboratorio." };
    if (vistos.has(c.estacionId)) return { ok: false, error: "Un equipo aparece dos veces en los cambios." };
    vistos.add(c.estacionId);
    final.set(c.estacionId, c.posicionId);
  }
  // Una posición no puede quedar con dos equipos.
  const ocupadas = new Map<string, string>();
  for (const [est, pos] of final) {
    if (!pos) continue;
    if (ocupadas.has(pos)) return { ok: false, error: "Dos equipos quedarían en la misma posición." };
    ocupadas.set(pos, est);
  }
  const reales = cambios.filter((c) => (actual.get(c.estacionId) ?? null) !== c.posicionId);
  const movimientos: Movimiento[] = reales.map((c) => {
    const desde = actual.get(c.estacionId) ?? null;
    const hacia = c.posicionId;
    const tipo: TipoMovimiento = !desde ? "ASIGNACION" : !hacia ? "RETIRO" : "TRASLADO";
    return { estacionId: c.estacionId, desde, hacia, tipo };
  });
  // Intercambio: dos equipos que se ocupan mutuamente la posición anterior.
  for (const a of movimientos) {
    if (a.tipo !== "TRASLADO") continue;
    const b = movimientos.find((m) => m !== a && m.desde === a.hacia && m.hacia === a.desde);
    if (b) {
      a.tipo = "INTERCAMBIO";
      b.tipo = "INTERCAMBIO";
    }
  }
  return { ok: true, movimientos };
}
