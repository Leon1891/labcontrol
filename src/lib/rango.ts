/**
 * Fechas por día en la hora de Honduras (ACC-08 y ACC-09).
 * Honduras usa UTC-6 todo el año (sin horario de verano), así que un día local va de
 * las 06:00 UTC de ese día a las 06:00 UTC del día siguiente.
 */
export const DESFASE_HONDURAS_MS = 6 * 60 * 60 * 1000;
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function esFechaISO(v: unknown): v is string {
  if (typeof v !== "string" || !PATRON_FECHA.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Día (AAAA-MM-DD) en Honduras al que pertenece un instante. */
export function fechaHonduras(d: Date): string {
  return new Date(d.getTime() - DESFASE_HONDURAS_MS).toISOString().slice(0, 10);
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Inicio (incluido) y fin (excluido) en UTC de los días locales [desde, hasta]. */
export function rangoHonduras(desde: string, hasta: string): { inicio: Date; fin: Date } {
  const inicio = new Date(new Date(`${desde}T00:00:00Z`).getTime() + DESFASE_HONDURAS_MS);
  const fin = new Date(new Date(`${sumarDias(hasta, 1)}T00:00:00Z`).getTime() + DESFASE_HONDURAS_MS);
  return { inicio, fin };
}

/** Normaliza desde/hasta: valores inválidos → últimos `diasPorDefecto` días; invertidos → se intercambian. */
export function leerRango(desde: unknown, hasta: unknown, hoy: string, diasPorDefecto = 7): { desde: string; hasta: string } {
  const h = esFechaISO(hasta) ? hasta : hoy;
  const d = esFechaISO(desde) ? desde : sumarDias(h, -(diasPorDefecto - 1));
  return d <= h ? { desde: d, hasta: h } : { desde: h, hasta: d };
}

export function minutosEntre(inicio: Date, fin: Date): number {
  return Math.max(0, Math.round((fin.getTime() - inicio.getTime()) / 60000));
}

/** Celda CSV segura: comillas escapadas y sin fórmulas (=, +, -, @) que Excel ejecutaría. */
export function celdaCsv(valor: string | number | null | undefined): string {
  let t = valor === null || valor === undefined ? "" : String(valor);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\n\r;]/.test(t) || t !== t.trim() ? `"${t.replace(/"/g, '""')}"` : t;
}

/** CSV con BOM UTF-8 (para que Excel muestre bien las tildes) y saltos de línea CRLF. */
export function generarCsv(encabezados: string[], filas: (string | number | null | undefined)[][]): string {
  return "\uFEFF" + [encabezados, ...filas].map((f) => f.map(celdaCsv).join(",")).join("\r\n") + "\r\n";
}