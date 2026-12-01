import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { conContexto } from "../db";
import { COOKIE_ACCESO, verificarToken } from "./jwt";
import type { Rol } from "@/generated/prisma/enums";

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

export async function requerirAdmin(): Promise<UsuarioActual> {
  const u = await requerirUsuario();
  if (u.rol !== "ADMINISTRADOR") redirect("/?denegado=1");
  return u;
}

/** Variante para acciones: lanza un error en lugar de redirigir. */
export async function exigirAdmin(): Promise<UsuarioActual> {
  const u = await obtenerUsuario();
  if (!u || u.rol !== "ADMINISTRADOR") throw new Error("No autorizado");
  return u;
}

export async function exigirUsuario(): Promise<UsuarioActual> {
  const u = await obtenerUsuario();
  if (!u) throw new Error("No autorizado");
  return u;
}

export async function ipCliente(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim().slice(0, 64);
}
