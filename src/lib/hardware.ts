import { createHash } from "node:crypto";
import { z } from "zod";

/** Esquema del JSON generado por scripts/capturar-hardware.ps1 (formato 1.0). */
const txt = z.string().trim().max(300).nullable().optional().transform((v) => (v ? v : null));
const num = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable().optional().transform((v) => v ?? null);

// PowerShell 5.1 serializa un arreglo de un elemento como objeto: se normaliza a arreglo.
const lista = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z.preprocess((v) => (v === null || v === undefined ? [] : Array.isArray(v) ? v : [v]), z.array(item).max(max));

export const capturaSchema = z.object({
  formato: z.literal("labcontrol-hardware"),
  version: z.literal("1.0"),
  versionScript: txt,
  capturadoEn: txt,
  equipo: z.object({ fabricante: txt, modelo: txt, nombre: txt, numeroSerie: txt, tipoSistema: txt }),
  procesadores: lista(z.object({ nombre: txt, fabricante: txt, nucleos: num, hilos: num, velocidadMaxMHz: num }), 8),
  memoria: z.object({
    totalBytes: num,
    modulos: lista(z.object({ capacidadBytes: num, velocidadMHz: num, fabricante: txt, numeroParte: txt, ranura: txt }), 32),
  }),
  discos: lista(z.object({ modelo: txt, interfaz: txt, tipoMedio: txt, tamanoBytes: num, numeroSerie: txt }), 32),
  graficas: lista(z.object({ nombre: txt, memoriaBytes: num, versionControlador: txt, resolucion: txt }), 8),
  placaBase: z.object({ fabricante: txt, producto: txt, numeroSerie: txt }),
  bios: z.object({ fabricante: txt, version: txt, fechaLanzamiento: txt, numeroSerie: txt }),
  sistemaOperativo: z.object({ nombre: txt, version: txt, compilacion: txt, arquitectura: txt }),
  noDisponible: lista(z.string().max(120), 64),
});

export type Captura = z.infer<typeof capturaSchema>;

export const TAMANO_MAXIMO_CAPTURA = 64 * 1024;

/**
 * Huella del hardware relevante: permite detectar cambios entre capturas
 * (procesador, memoria, discos, gráficos y placa base).
 */
export function huellaHardware(c: Captura): string {
  const base = {
    cpu: c.procesadores.map((p) => p.nombre),
    ram: c.memoria.totalBytes,
    modulos: c.memoria.modulos.map((m) => [m.capacidadBytes, m.numeroParte]).sort(),
    discos: c.discos.map((d) => [d.modelo, d.tamanoBytes, d.numeroSerie]).sort(),
    gpu: c.graficas.map((g) => g.nombre).sort(),
    placa: [c.placaBase.fabricante, c.placaBase.producto, c.placaBase.numeroSerie],
  };
  return createHash("sha256").update(JSON.stringify(base)).digest("hex");
}

/** Campos resumidos que se guardan en columnas para consulta rápida. */
export function resumenCaptura(c: Captura) {
  const cpu = c.procesadores[0];
  const almacenamiento = c.discos.reduce((s, d) => s + (d.tamanoBytes ?? 0), 0);
  return {
    fabricante: c.equipo.fabricante,
    modelo: c.equipo.modelo,
    nombreEquipo: c.equipo.nombre,
    procesador: cpu?.nombre ?? null,
    nucleos: c.procesadores.reduce((s, p) => s + (p.nucleos ?? 0), 0) || null,
    hilos: c.procesadores.reduce((s, p) => s + (p.hilos ?? 0), 0) || null,
    ramTotalBytes: c.memoria.totalBytes !== null ? BigInt(c.memoria.totalBytes) : null,
    almacenamientoBytes: almacenamiento > 0 ? BigInt(almacenamiento) : null,
    tarjetaGrafica: c.graficas.map((g) => g.nombre).filter(Boolean).join(" · ") || null,
    sistemaOperativo: c.sistemaOperativo.nombre,
    arquitectura: c.sistemaOperativo.arquitectura,
    versionScript: c.versionScript,
  };
}

/**
 * Valores de relleno que algunos fabricantes dejan en la BIOS («To be filled by O.E.M.»,
 * «System Serial Number», «Default string»…). No identifican nada: nunca se asignan al equipo.
 */
const RELLENO_FABRICANTE = /^(to be filled( by o\.?e\.?m\.?)?|default( string)?|system (product name|serial number|manufacturer|version)|not (applicable|specified|available)|o\.?e\.?m\.?|none|n\/?a|unknown|0+|x+|\.+|-+)$/i;

export function valorUtil(v: string | null | undefined): string | null {
  const t = v?.trim();
  return t && !RELLENO_FABRICANTE.test(t) ? t : null;
}

const mismoValor = (a: string | null, b: string | null) => (a ?? "").trim().toUpperCase() === (b ?? "").trim().toUpperCase();

export type CampoCaptura = "fabricante" | "modelo" | "numeroSerie";
export type CambioCaptura = { campo: CampoCaptura; actual: string | null; nuevo: string };

/**
 * Datos de identificación del equipo que una captura puede asignar a su ficha.
 * - Fabricante y modelo se completan o actualizan con lo detectado.
 * - El número de serie solo se completa si el equipo no tiene uno: si ya tiene uno DISTINTO,
 *   la captura podría ser de otra computadora y no se asigna nada (conflictoSerie).
 */
export function cambiosDesdeCaptura(
  equipo: { fabricante: string | null; modelo: string | null; numeroSerie: string | null },
  captura: Captura,
): { cambios: CambioCaptura[]; conflictoSerie: boolean } {
  const detectado = {
    fabricante: valorUtil(captura.equipo.fabricante),
    modelo: valorUtil(captura.equipo.modelo),
    numeroSerie: valorUtil(captura.equipo.numeroSerie),
  };
  const conflictoSerie = detectado.numeroSerie !== null && equipo.numeroSerie !== null && !mismoValor(detectado.numeroSerie, equipo.numeroSerie);
  if (conflictoSerie) return { cambios: [], conflictoSerie };
  const cambios: CambioCaptura[] = [];
  for (const campo of ["fabricante", "modelo", "numeroSerie"] as const) {
    const nuevo = detectado[campo];
    if (nuevo !== null && !mismoValor(nuevo, equipo[campo])) cambios.push({ campo, actual: equipo[campo], nuevo });
  }
  return { cambios, conflictoSerie };
}
