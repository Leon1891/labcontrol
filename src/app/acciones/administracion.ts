"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sesion";
import { auditar } from "@/lib/auditoria";
import { correoInstitucionalSchema, esCorreoDocente, mensajeDominioDocente } from "@/lib/correo";
import { env } from "@/lib/env";
import { conContexto, esErrorUnico } from "@/lib/db";

export type EstadoAdmin = { ok?: boolean; error?: string; mensaje?: string };

const autorizarSchema = () => z.object({
  correo: correoInstitucionalSchema(env().DOMINIOS_DOCENTES, mensajeDominioDocente(env().DOMINIOS_DOCENTES)),
  nombre: z.string().trim().min(3, "Indique el nombre completo").max(120),
  rol: z.enum(["ADMINISTRADOR", "INGENIERO"]),
});

/** Autoriza a un docente (solo dominios DOMINIOS_DOCENTES). No existe registro público. */
export async function autorizarUsuario(_: EstadoAdmin, form: FormData): Promise<EstadoAdmin> {
  const u = await exigirAdmin();
  const v = autorizarSchema().safeParse(Object.fromEntries(form));
  if (!v.success) return { error: v.error.issues[0]?.message };
  try {
    await conContexto({ usuarioId: u.id }, async (tx) => {
      const existente = await tx.usuario.findUnique({ where: { correo: v.data.correo } });
      if (existente && existente.activo) throw new Error("YA_ACTIVO");
      const r = existente
        ? await tx.usuario.update({ where: { id: existente.id }, data: { ...v.data, activo: true, revocadoEn: null } })
        : await tx.usuario.create({ data: v.data });
      await auditar(tx, { usuarioId: u.id, accion: "ACCESO_AUTORIZADO", entidad: "usuario", entidadId: r.id, detalles: { correo: r.correo, rol: r.rol } });
    });
  } catch (e) {
    if ((e instanceof Error && e.message === "YA_ACTIVO") || esErrorUnico(e)) return { error: "Ese correo ya tiene acceso autorizado." };
    throw e;
  }
  revalidatePath("/administracion");
  return { ok: true, mensaje: "Acceso autorizado." };
}

/** Revocación inmediata: desactiva al usuario y revoca todas sus sesiones. */
export async function revocarAcceso(form: FormData) {
  const u = await exigirAdmin();
  const id = z.string().uuid().parse(form.get("usuarioId"));
  if (id === u.id) throw new Error("No puede revocar su propio acceso.");
  await conContexto({ usuarioId: u.id }, async (tx) => {
    const ahora = new Date();
    const r = await tx.usuario.update({ where: { id }, data: { activo: false, revocadoEn: ahora } });
    await tx.sesionAuth.updateMany({ where: { usuarioId: id, revocadaEn: null }, data: { revocadaEn: ahora } });
    await auditar(tx, { usuarioId: u.id, accion: "ACCESO_REVOCADO", entidad: "usuario", entidadId: id, detalles: { correo: r.correo } });
  });
  revalidatePath("/administracion");
}

export async function cambiarRol(form: FormData) {
  const u = await exigirAdmin();
  const id = z.string().uuid().parse(form.get("usuarioId"));
  const rol = z.enum(["ADMINISTRADOR", "INGENIERO"]).parse(form.get("rol"));
  if (id === u.id) throw new Error("No puede cambiar su propio rol.");
  let resultado: "ok" | "correo" | "error" = "ok";
  try {
    resultado = await conContexto({ usuarioId: u.id }, async (tx) => {
      const objetivo = await tx.usuario.findUnique({ where: { id }, select: { correo: true } });
      // Solo el personal con correo docente puede ser ADMINISTRADOR o INGENIERO
      // (la base de datos lo exige además con el CHECK usuarios_correo_segun_rol).
      if (!objetivo || !esCorreoDocente(objetivo.correo, env().DOMINIOS_DOCENTES)) return "correo";
      await tx.usuario.update({ where: { id }, data: { rol } });
      await auditar(tx, { usuarioId: u.id, accion: "ROL_CAMBIADO", entidad: "usuario", entidadId: id, detalles: { rol } });
      return "ok";
    });
  } catch (e) {
    console.error("[administracion] error al cambiar el rol", e);
    resultado = "error";
  }
  revalidatePath("/administracion");
  if (resultado !== "ok") redirect(`/administracion?error=${resultado === "correo" ? "rol-correo" : "rol"}`);
}
