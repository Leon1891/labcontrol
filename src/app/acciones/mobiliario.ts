"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sesion";
import { auditar } from "@/lib/auditoria";
import { conContexto, esErrorUnico } from "@/lib/db";
import type { EstadoFormulario } from "./inventario";

const codigo = z
  .string()
  .trim()
  .max(60)
  .transform((v) => v.toUpperCase())
  .refine((v) => v === "" || /^[A-Z0-9](?:[A-Z0-9._/-]| (?! ))*$/.test(v), "Solo letras, números, espacios simples y . _ / -");

const nuevoSchema = z.object({
  tipo: z.enum(["SILLA", "MESA", "OTRO"]),
  codigoPatrimonial: codigo,
  notas: z.string().trim().max(500).optional().transform((v) => v || null),
});

/** Registra una silla, mesa u otro mueble (solo administración). */
export async function registrarMobiliario(_: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const u = await exigirAdmin();
  const v = nuevoSchema.safeParse(Object.fromEntries(form));
  if (!v.success) return { error: v.error.issues[0]?.message ?? "Datos no válidos." };
  const { tipo, codigoPatrimonial, notas } = v.data;
  if (!codigoPatrimonial && !notas) return { error: "Indica el código de inventario o una nota que identifique el mueble." };
  try {
    await conContexto({ usuarioId: u.id }, async (tx) => {
      const lab = await tx.laboratorio.findFirst({ orderBy: { creadoEn: "asc" }, select: { id: true } });
      const m = await tx.mobiliario.create({
        data: { tipo, codigoPatrimonial: codigoPatrimonial || null, notas, laboratorioId: lab?.id ?? null, procedencia: "Registro manual" },
      });
      await auditar(tx, { usuarioId: u.id, accion: "MOBILIARIO_REGISTRADO", entidad: "mobiliario", entidadId: m.id, detalles: { tipo, codigoPatrimonial: m.codigoPatrimonial } });
    });
  } catch (e) {
    if (esErrorUnico(e)) return { error: "Ya existe un mueble con ese código de inventario." };
    console.error("[mobiliario] registrar", e);
    return { error: "No se pudo registrar el mueble." };
  }
  revalidatePath("/inventario/mobiliario");
  return { ok: true, mensaje: "Mueble registrado." };
}

const estadoSchema = z.object({
  id: z.string().uuid(),
  estado: z.enum(["BUENO", "DANADO", "RETIRADO"]),
});

/** Cambia el estado de un mueble (bueno, dañado o retirado). */
export async function cambiarEstadoMobiliario(form: FormData) {
  const u = await exigirAdmin();
  const { id, estado } = estadoSchema.parse(Object.fromEntries(form));
  await conContexto({ usuarioId: u.id }, async (tx) => {
    const antes = await tx.mobiliario.findUniqueOrThrow({ where: { id }, select: { estado: true } });
    if (antes.estado === estado) return;
    await tx.mobiliario.update({ where: { id }, data: { estado } });
    await auditar(tx, { usuarioId: u.id, accion: "MOBILIARIO_ACTUALIZADO", entidad: "mobiliario", entidadId: id, detalles: { antes: antes.estado, despues: estado } });
  });
  revalidatePath("/inventario/mobiliario");
}
