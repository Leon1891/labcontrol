/**
 * Plano PROVISIONAL del laboratorio (forma de L).
 * Sistema de coordenadas SVG: viewBox 0 0 400 600, origen en la esquina superior izquierda.
 *
 * - Brazo superior (ancho completo): VPS en la esquina superior izquierda.
 * - Brazo derecho (vertical): computadoras junto a la pared derecha y junto a la
 *   pared interior izquierda; puerta en la parte inferior derecha.
 * - Área central despejada para circulación.
 *
 * La cantidad de computadoras por pared NO está confirmada. Distribución provisional:
 *   pared derecha: estaciones 21–32 (12) · pared interior izquierda: 33–39 (7).
 * Las posiciones definitivas se guardan en estaciones.pos_x / pos_y y pueden editarse
 * desde la ficha técnica sin cambiar código.
 */
export const MAPA = {
  ancho: 400,
  alto: 600,
  // Contorno en L
  contorno: "16,16 384,16 384,584 196,584 196,236 16,236",
  vps: { x: 34, y: 34, ancho: 64, alto: 44 },
  puerta: { x1: 300, x2: 368, y: 584 },
  estacion: { ancho: 44, alto: 30 },
} as const;

export type PosicionEstacion = { numero: number; x: number; y: number; ubicacion: string };

export function posicionesProvisionales(): PosicionEstacion[] {
  const pos: PosicionEstacion[] = [];
  for (let i = 0; i < 12; i++) {
    pos.push({ numero: 21 + i, x: 332, y: 40 + i * 42, ubicacion: "Pared derecha" });
  }
  for (let i = 0; i < 7; i++) {
    pos.push({ numero: 33 + i, x: 206, y: 262 + i * 44, ubicacion: "Pared interior izquierda" });
  }
  return pos;
}
