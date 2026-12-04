import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { conContexto } from "../db";
import { COOKIE_ACCESO, verificarToken } from "./jwt";
import type { Rol } from "@/generated/prisma/enums";
import { ipDesdeCabeceras } from "../ip";
import { env } from "../env";

export type UsuarioActual = {
  id: string;
  correo: string;
  nombre: string;
  rol: Rol;
  sesionId: string;
};

/**
 * Obtiene el usuario autenticado. Verifica la firma del JWT y, además, consulta la
 * sesión en PostgreSQL en cada petición: si el acceso o la sesión fueron revocados,
 * la denegación es inmediata aunque el JWT siga vigente.
 */
export const obtenerUsuario = cache(async (): Promise<UsuarioActual | null> => {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return null;
  const carga = await verificarToken(token, "acceso");
  if (!carga) return null;
  const sesion = await conContexto({ usuarioId: carga.sub }, (tx) =>
    tx.sesionAuth.findFirst({
      where: { id: carga.sid, usuarioId: carga.sub, revocadaEn: null, expiraEn: { gt: new Date() } },
      include: { usuario: true },
    }),
  );
  if (!sesion || !sesion.usuario.activo) return null;
  const u = sesion.usuario;
  return { id: u.id, correo: u.correo, nombre: u.nombre, rol: u.rol, sesionId: sesion.id };
});

export async function requerirUsuario(): Promise<UsuarioActual> {
  const u = await obtenerUsuario();
  if (!u) redirect("/acceso");
  return u;
}

/** ADMINISTRADOR o INGENIERO (docs/CONTRATOS.md §4). */
export function esPersonal(u: Pick<UsuarioActual, "rol">): boolean {
  return u.rol === "ADMINISTRADOR" || u.rol === "INGENIERO";
}

/** Páginas del portal: solo personal. Los estudiantes van a su flujo simplificado. */
export async function requerirPersonal(): Promise<UsuarioActual> {
  const u = await requerirUsuario();
  if (!esPersonal(u)) redirect("/registro");
  return u;
}

/** Flujo de estudiantes (/registro). El personal vuelve al portal. */
export async function requerirEstudiante(): Promise<UsuarioActual> {
  const u = await requerirUsuario();
  if (u.rol !== "ESTUDIANTE") redirect("/");
  return u;
}

export async function requerirAdmin(): Promise<UsuarioActual> {
  const u = await requerirPersonal();
  if (u.rol !== "ADMINISTRADOR") redirect("/?denegado=1");
  return u;
}

/** Variante para acciones: lanza un error en lugar de redirigir. */
export async function exigirAdmin(): Promise<UsuarioActual> {
  const u = await obtenerUsuario();
  if (!u || u.rol !== "ADMINISTRADOR") throw new Error("No autorizado");
  return u;
}

/** Variante para acciones del personal (ADMINISTRADOR o INGENIERO). */
export async function exigirPersonal(): Promise<UsuarioActual> {
  const u = await obtenerUsuario();
  if (!u || !esPersonal(u)) throw new Error("No autorizado");
  return u;
}
export async function exigirUsuario(): Promise<UsuarioActual> {
  const u = await obtenerUsuario();
  if (!u) throw new Error("No autorizado");
  return u;
}

/** IP del cliente: solo se confía en las cabeceras detrás de Nginx (ACC-11, ver src/lib/ip.ts). */
export async function ipCliente(): Promise<string> {
  return ipDesdeCabeceras(await headers(), env().CONFIAR_PROXY === "true");
}
