import { z } from "zod";

/**
 * LabControl está destinado al personal docente.
 *  - @unah.edu.hn  → docentes y personal administrativo (PERMITIDO)
 *  - @unah.hn      → estudiantes (RECHAZADO)
 *  - otros dominios → RECHAZADOS
 * Esta validación se usa en el cliente y en el servidor; la base de datos
 * aplica además una restricción CHECK equivalente.
 */
export const DOMINIO_DOCENTE = "unah.edu.hn";
const PATRON_DOCENTE = /^[a-z0-9._%+-]+@unah\.edu\.hn$/;

export function normalizarCorreo(valor: string): string {
  return valor.normalize("NFKC").trim().toLowerCase();
}

export function esCorreoDocente(valor: string): boolean {
  const correo = normalizarCorreo(valor);
  return correo.length <= 254 && PATRON_DOCENTE.test(correo);
}

export const MENSAJE_DOMINIO = "Ingresa un correo institucional docente válido (@unah.edu.hn).";

export const correoDocenteSchema = z
  .string({ error: MENSAJE_DOMINIO })
  .max(254, MENSAJE_DOMINIO)
  .transform(normalizarCorreo)
  .refine((v) => PATRON_DOCENTE.test(v), MENSAJE_DOMINIO);
