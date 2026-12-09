import { z } from "zod";
import type { EstadoIncidencia } from "@/generated/prisma/enums";

/**
 * Ciclo de vida de una incidencia (docs/CONTRATOS.md §5):
 *   ABIERTA → EN_PROCESO → RESUELTA
 * Se permite pasar de ABIERTA a RESUELTA directamente. Una incidencia resuelta no se reabre:
 * si la falla reaparece, se reporta una incidencia nueva y el historial queda limpio.
 */
export const TRANSICIONES: Record<EstadoIncidencia, readonly EstadoIncidencia[]> = {
  ABIERTA: ["EN_PROCESO", "RESUELTA"],
  EN_PROCESO: ["RESUELTA"],
  RESUELTA: [],
};

export const ESTADO_INCIDENCIA: Record<EstadoIncidencia, string> = {
  ABIERTA: "Abierta",
  EN_PROCESO: "En proceso",
  RESUELTA: "Resuelta",
};

export function puedeTransicionar(desde: EstadoIncidencia, hacia: EstadoIncidencia): boolean {
  return TRANSICIONES[desde].includes(hacia);
}

/** Estados desde los que se puede llegar a `hacia`. Sirve para el UPDATE condicionado (evita carreras). */
export function estadosPrevios(hacia: EstadoIncidencia): EstadoIncidencia[] {
  return (Object.keys(TRANSICIONES) as EstadoIncidencia[]).filter((d) => puedeTransicionar(d, hacia));
}

/** Una incidencia no resuelta bloquea el uso de la estación en el mapa. */
export const estaActiva = (estado: EstadoIncidencia): boolean => estado !== "RESUELTA";

const texto = (min: number, max: number, mensaje: string) => z.string().trim().min(min, mensaje).max(max);

/** Cambio de estado. Resolver exige describir el mantenimiento realizado (se guarda en `mantenimientos`). */
export const cambioEstadoSchema = z
  .object({
    incidenciaId: z.string().uuid("Incidencia no válida."),
    estado: z.enum(["EN_PROCESO", "RESUELTA"]),
    detalle: z.string().trim().max(1000, "El detalle no puede superar 1000 caracteres.").optional(),
  })
  .refine((v) => v.estado !== "RESUELTA" || (v.detalle?.length ?? 0) >= 3, {
    path: ["detalle"],
    message: "Describe la reparación realizada (mínimo 3 caracteres).",
  });

export const comentarioSchema = z.object({
  incidenciaId: z.string().uuid("Incidencia no válida."),
  comentario: texto(2, 1000, "Escribe un comentario (mínimo 2 caracteres)."),
});

/** `asignadaAId` vacío significa "sin asignar". */
export const asignacionSchema = z.object({
  incidenciaId: z.string().uuid("Incidencia no válida."),
  asignadaAId: z
    .union([z.string().uuid("Persona no válida."), z.literal("")])
    .transform((v) => (v === "" ? null : v)),
});

export type CambioEstado = z.infer<typeof cambioEstadoSchema>;

/* ---------- Filtro por fecha (día calendario de Honduras) ---------- */

/** America/Tegucigalpa es UTC-6 todo el año (no hay horario de verano). */
const OFFSET_HONDURAS = "-06:00";

/** Inicio (00:00 hora de Honduras) del día `AAAA-MM-DD`, o null si el texto no es una fecha real. */
export function inicioDeDia(fecha: string | undefined): Date | null {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const [a, m, d] = fecha.split("-").map(Number);
  const control = new Date(Date.UTC(a, m - 1, d));
  if (control.getUTCFullYear() !== a || control.getUTCMonth() !== m - 1 || control.getUTCDate() !== d) return null;
  return new Date(`${fecha}T00:00:00${OFFSET_HONDURAS}`);
}

/** Rango [desde, hasta] inclusivo por días locales, listo para un filtro `creadaEn` de Prisma. */
export function limitesDia(desde?: string, hasta?: string): { gte?: Date; lt?: Date } | undefined {
  const gte = inicioDeDia(desde);
  const fin = inicioDeDia(hasta);
  const lt = fin ? new Date(fin.getTime() + 24 * 60 * 60 * 1000) : undefined;
  if (!gte && !lt) return undefined;
  return { ...(gte ? { gte } : {}), ...(lt ? { lt } : {}) };
}
