/**
 * Plano del laboratorio (forma de L).
 * Sistema de coordenadas SVG: viewBox 0 0 400 600, origen en la esquina superior izquierda.
 *
 * - Brazo superior (ancho completo): VPS en la esquina superior izquierda y el área
 *   independiente de equipos de prácticas.
 * - Brazo derecho (vertical): posiciones junto a la pared derecha y junto a la pared
 *   interior izquierda; puerta en la parte inferior derecha.
 *
 * IMPORTANTE: el plano define POSICIONES físicas, no computadoras. Qué computadora ocupa
 * cada posición se guarda en la base de datos (ubicaciones_estaciones) y se cambia desde
 * "Editar distribución", sin modificar código. El número de caja no determina la posición.
 */
export const MAPA = {
  ancho: 400,
  alto: 600,
  // Contorno en L
  contorno: "16,16 384,16 384,584 196,584 196,236 16,236",
  vps: { x: 34, y: 34, ancho: 64, alto: 44 },
  puerta: { x1: 300, x2: 368, y: 584 },
  estacion: { ancho: 44, alto: 30 },
  // Recuadro del área de prácticas (brazo superior)
  practicas: { x: 22, y: 138, ancho: 220, alto: 78 },
} as const;

export type PosicionPlano = { area: "ESTACIONES" | "PRACTICAS"; codigo: string; x: number; y: number; orden: number };

/** Áreas del plano inicial. Cada área solo admite equipos de su categoría. */
export const AREAS_PLANO = [
  { codigo: "ESTACIONES", nombre: "Estaciones del laboratorio", categoria: "LABORATORIO", orden: 1 },
  { codigo: "PRACTICAS", nombre: "Equipos de prácticas", categoria: "PRACTICAS", orden: 2 },
] as const;

/**
 * Posiciones del plano inicial (mismas coordenadas que la migración que lo creó):
 * 01–12 pared derecha, 13–19 pared interior izquierda, 20 pared superior y P1–P4 prácticas.
 */
export function posicionesPlano(): PosicionPlano[] {
  const pos: PosicionPlano[] = [];
  for (let n = 1; n <= 20; n++) {
    const x = n <= 12 ? 332 : n <= 19 ? 206 : 130;
    const y = n <= 12 ? 40 + (n - 1) * 42 : n <= 19 ? 262 + (n - 13) * 44 : 40;
    pos.push({ area: "ESTACIONES", codigo: String(n).padStart(2, "0"), x, y, orden: n });
  }
  for (let n = 1; n <= 4; n++) pos.push({ area: "PRACTICAS", codigo: `P${n}`, x: 30 + (n - 1) * 52, y: 168, orden: n });
  return pos;
}

/** Zona del plano en la que se encuentra una posición (texto para la interfaz). */
export function zonaDe(x: number, y: number): string {
  if (y >= 150 && y <= 216 && x < 250) return "Área de prácticas";
  if (x >= 300) return "Pared derecha";
  if (x >= 196 && y >= 236) return "Pared interior izquierda";
  return "Pared superior";
}
