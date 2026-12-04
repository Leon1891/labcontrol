import { DESFASE_HONDURAS_MS, fechaHonduras } from "./rango";

/**
 * Agregación de horas de uso (ACC-09). Funciones puras, con pruebas unitarias.
 * Cada uso se RECORTA al rango consultado y se reparte por día y por hora en la hora de
 * Honduras: un uso de 23:30 a 00:30 cuenta 30 min para cada día.
 */
export type RegistroUso = { estacion: string; rol: string | null; inicio: Date; fin: Date };
export type Fila = { clave: string; minutos: number; usos: number };

export type Reporte = {
  totalMinutos: number;
  totalUsos: number;
  porEstacion: Fila[]; // de más a menos usada (incluye estaciones sin uso)
  porDia: Fila[]; // en orden cronológico (incluye días sin uso)
  porRol: Fila[];
  porFranja: Fila[]; // horas 0 a 23 de Honduras
};

const HORA_MS = 60 * 60 * 1000;

function sumar(m: Map<string, Fila>, clave: string, minutos: number, usos: number) {
  const f = m.get(clave) ?? { clave, minutos: 0, usos: 0 };
  f.minutos += minutos;
  f.usos += usos;
  m.set(clave, f);
}

export function agregarUso(registros: RegistroUso[], rango: { inicio: Date; fin: Date }, estaciones: string[] = [], dias: string[] = []): Reporte {
  const porEstacion = new Map<string, Fila>(estaciones.map((e) => [e, { clave: e, minutos: 0, usos: 0 }]));
  const porDia = new Map<string, Fila>(dias.map((d) => [d, { clave: d, minutos: 0, usos: 0 }]));
  const porRol = new Map<string, Fila>();
  const porFranja = new Map<string, Fila>(Array.from({ length: 24 }, (_, h) => [String(h).padStart(2, "0"), { clave: String(h).padStart(2, "0"), minutos: 0, usos: 0 }]));
  let totalMs = 0;
  let totalUsos = 0;

  for (const r of registros) {
    const ini = Math.max(r.inicio.getTime(), rango.inicio.getTime());
    const fin = Math.min(r.fin.getTime(), rango.fin.getTime());
    if (fin <= ini) continue;
    totalMs += fin - ini;
    totalUsos += 1;
    sumar(porEstacion, r.estacion, (fin - ini) / 60000, 1);
    sumar(porRol, r.rol ?? "SIN_ROL", (fin - ini) / 60000, 1);
    sumar(porDia, fechaHonduras(new Date(ini)), 0, 1);
    // Reparto por tramos de una hora local (también reparte entre días).
    let t = ini;
    while (t < fin) {
      const local = t - DESFASE_HONDURAS_MS;
      const siguiente = Math.min(fin, Math.floor(local / HORA_MS) * HORA_MS + HORA_MS + DESFASE_HONDURAS_MS);
      const minutos = (siguiente - t) / 60000;
      sumar(porFranja, String(new Date(local).getUTCHours()).padStart(2, "0"), minutos, 0);
      sumar(porDia, fechaHonduras(new Date(t)), minutos, 0);
      t = siguiente;
    }
  }

  const redondear = (f: Fila): Fila => ({ ...f, minutos: Math.round(f.minutos) });
  return {
    totalMinutos: Math.round(totalMs / 60000),
    totalUsos,
    porEstacion: [...porEstacion.values()].map(redondear).sort((a, b) => b.minutos - a.minutos || a.clave.localeCompare(b.clave)),
    porDia: [...porDia.values()].map(redondear).sort((a, b) => a.clave.localeCompare(b.clave)),
    porRol: [...porRol.values()].map(redondear).sort((a, b) => b.minutos - a.minutos),
    porFranja: [...porFranja.values()].map(redondear),
  };
}

/** Días AAAA-MM-DD entre desde y hasta (incluidos). */
export function diasEntre(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  for (let d = new Date(`${desde}T00:00:00Z`); d.toISOString().slice(0, 10) <= hasta; d.setUTCDate(d.getUTCDate() + 1)) {
    dias.push(d.toISOString().slice(0, 10));
    if (dias.length > 400) break;
  }
  return dias;
}

export const horas = (minutos: number) => (minutos / 60).toFixed(1);