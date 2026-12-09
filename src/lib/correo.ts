import { z } from "zod";

/**
 * Dominios institucionales (ACC-02).
 *  - Docentes y personal (ADMINISTRADOR, INGENIERO): DOMINIOS_DOCENTES
 *  - Estudiantes (ESTUDIANTE): DOMINIOS_ESTUDIANTES
 * Los dominios definitivos NO están confirmados por la institución: el servidor los lee de
 * las variables de entorno (src/lib/env.ts). Estos son los valores predeterminados.
 * La coincidencia es exacta: no se aceptan subdominios (x@sub.unah.hn) ni sufijos
 * (x@unah.hn.evil.com). La base de datos aplica además el CHECK usuarios_correo_segun_rol.
 */
export const DOMINIOS_DOCENTES_PREDETERMINADOS: readonly string[] = ["unah.edu.hn"];
export const DOMINIOS_ESTUDIANTES_PREDETERMINADOS: readonly string[] = ["unah.hn"];

/** Dominio válido: etiquetas de letras, números y guiones separadas por puntos. */
export const PATRON_DOMINIO = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const PATRON_USUARIO = /^[a-z0-9._%+-]+$/;

export function normalizarCorreo(valor: string): string {
  return valor.normalize("NFKC").trim().toLowerCase();
}

/** Convierte "unah.edu.hn, @otro.hn" en ["unah.edu.hn", "otro.hn"] (sin repetidos). */
export function parsearDominios(texto: string): string[] {
  const lista = texto
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter((d) => d.length > 0);
  return [...new Set(lista)];
}

/** true si el correo pertenece exactamente a uno de los dominios indicados. */
export function esCorreoDeDominios(valor: string, dominios: readonly string[]): boolean {
  const correo = normalizarCorreo(valor);
  if (correo.length > 254) return false;
  const arroba = correo.lastIndexOf("@");
  if (arroba <= 0) return false;
  return PATRON_USUARIO.test(correo.slice(0, arroba)) && dominios.includes(correo.slice(arroba + 1));
}

export function esCorreoDocente(valor: string, dominios: readonly string[] = DOMINIOS_DOCENTES_PREDETERMINADOS): boolean {
  return esCorreoDeDominios(valor, dominios);
}

export function esCorreoEstudiante(valor: string, dominios: readonly string[] = DOMINIOS_ESTUDIANTES_PREDETERMINADOS): boolean {
  return esCorreoDeDominios(valor, dominios);
}

/** "@unah.edu.hn" o "@unah.edu.hn o @otro.hn", para mensajes y ayudas. */
export function listarDominios(dominios: readonly string[]): string {
  return dominios.map((d) => `@${d}`).join(" o ");
}

export function mensajeDominioDocente(dominios: readonly string[] = DOMINIOS_DOCENTES_PREDETERMINADOS): string {
  return `Ingresa un correo institucional docente válido (${listarDominios(dominios)}).`;
}

export function mensajeDominioEstudiante(dominios: readonly string[] = DOMINIOS_ESTUDIANTES_PREDETERMINADOS): string {
  return `Ingresa tu correo institucional estudiantil (${listarDominios(dominios)}).`;
}

/** Esquema Zod: normaliza el correo y exige uno de los dominios indicados. */
export function correoInstitucionalSchema(dominios: readonly string[], mensaje: string) {
  return z
    .string({ error: mensaje })
    .max(254, mensaje)
    .transform(normalizarCorreo)
    .refine((v) => esCorreoDeDominios(v, dominios), mensaje);
}

/** Nombre inicial a partir del correo: "juan.perez@unah.hn" → "Juan Perez". */
export function nombreDesdeCorreo(correo: string): string {
  const usuario = normalizarCorreo(correo).split("@")[0] ?? "";
  const nombre = usuario
    .split(/[._+-]+/)
    .filter((p) => /[a-z]/.test(p))
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ")
    .slice(0, 120);
  return nombre || "Estudiante";
}
// Compatibilidad: valores con los dominios predeterminados.
export const MENSAJE_DOMINIO = mensajeDominioDocente();
export const correoDocenteSchema = correoInstitucionalSchema(DOMINIOS_DOCENTES_PREDETERMINADOS, MENSAJE_DOMINIO);
