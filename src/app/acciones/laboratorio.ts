"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin, exigirUsuario } from "@/lib/auth/sesion";
import { auditar } from "@/lib/auditoria";
import { conContexto, esErrorUnico } from "@/lib/db";

export type EstadoAccion = { ok?: boolean; error?: string; mensaje?: string };

function refrescar() {
  revalidatePath("/laboratorio");
  revalidatePath("/");
}

export async function registrarEntrada(): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  try {
    await conContexto({ usuarioId: u.id }, async (tx) => {
      const s = await tx.sesionLaboratorio.create({ data: { usuarioId: u.id } });
      await auditar(tx, { usuarioId: u.id, accion: "ENTRADA_LABORATORIO", entidad: "sesion_laboratorio", entidadId: s.id });
    });
  } catch (e) {
    if (esErrorUnico(e)) return { error: "Ya tienes una entrada registrada." };
    throw e;
  }
  refrescar();
  return { ok: true, mensaje: "Entrada registrada." };
}

/** Registra la salida y libera todas las estaciones que el usuario tenga en uso. */
export async function registrarSalida(): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  const n = await conContexto({ usuarioId: u.id }, async (tx) => {
    const ahora = new Date();
    const liberadas = await tx.sesionUso.updateMany({ where: { usuarioId: u.id, finEn: null }, data: { finEn: ahora } });
    const s = await tx.sesionLaboratorio.updateMany({ where: { usuarioId: u.id, salidaEn: null }, data: { salidaEn: ahora } });
    if (s.count > 0) await auditar(tx, { usuarioId: u.id, accion: "SALIDA_LABORATORIO", entidad: "sesion_laboratorio", detalles: { estacionesLiberadas: liberadas.count } });
    return s.count;
  });
  refrescar();
  return n > 0 ? { ok: true, mensaje: "Salida registrada. Estaciones liberadas." } : { error: "No tienes una entrada abierta." };
}

const idsSchema = z.array(z.string().uuid()).min(1, "Selecciona al menos una computadora.").max(10);

/** Registra la utilización de una o varias estaciones. Una estación no puede ocuparse dos veces. */
export async function usarEstaciones(ids: string[]): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  const v = idsSchema.safeParse(ids);
  if (!v.success) return { error: v.error.issues[0]?.message };
  try {
    await conContexto({ usuarioId: u.id }, async (tx) => {
      const sesion = await tx.sesionLaboratorio.findFirst({ where: { usuarioId: u.id, salidaEn: null } });
      if (!sesion) throw new Error("SIN_ENTRADA");
      const estaciones = await tx.estacion.findMany({
        where: { id: { in: v.data }, esExterna: false },
        include: { _count: { select: { incidencias: { where: { estado: { not: "RESUELTA" } } } } } },
      });
      if (estaciones.length !== v.data.length) throw new Error("NO_ENCONTRADA");
      const bloqueada = estaciones.find((e) => e.estado !== "OPERATIVA" || e._count.incidencias > 0);
      if (bloqueada) throw new Error(`NO_DISPONIBLE:${bloqueada.codigo}`);
      for (const e of estaciones) {
        await tx.sesionUso.create({ data: { sesionLaboratorioId: sesion.id, estacionId: e.id, usuarioId: u.id } });
      }
      await auditar(tx, { usuarioId: u.id, accion: "USO_ESTACIONES", entidad: "sesion_laboratorio", entidadId: sesion.id, detalles: { estaciones: estaciones.map((e) => e.codigo) } });
    });
  } catch (e) {
    if (esErrorUnico(e)) return { error: "Una de las computadoras seleccionadas acaba de ser ocupada. Actualiza el mapa." };
    if (e instanceof Error && e.message === "SIN_ENTRADA") return { error: "Primero registra tu entrada al laboratorio." };
    if (e instanceof Error && e.message.startsWith("NO_DISPONIBLE:")) return { error: `La estación ${e.message.split(":")[1]} no está disponible.` };
    if (e instanceof Error && e.message === "NO_ENCONTRADA") return { error: "Estación no válida." };
    throw e;
  }
  refrescar();
  return { ok: true, mensaje: "Utilización registrada." };
}

export async function liberarEstacion(usoId: string): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  const id = z.string().uuid().parse(usoId);
  const n = await conContexto({ usuarioId: u.id }, async (tx) => {
    const r = await tx.sesionUso.updateMany({ where: { id, usuarioId: u.id, finEn: null }, data: { finEn: new Date() } });
    if (r.count) await auditar(tx, { usuarioId: u.id, accion: "ESTACION_LIBERADA", entidad: "sesion_uso", entidadId: id });
    return r.count;
  });
  refrescar();
  return n ? { ok: true, mensaje: "Estación liberada." } : { error: "No se encontró el uso activo." };
}

const fallaSchema = z.object({
  estacionId: z.string().uuid(),
  descripcion: z.string().trim().min(5, "Describe brevemente la falla (mínimo 5 caracteres).").max(1000),
});

export async function reportarFalla(estacionId: string, descripcion: string): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  const v = fallaSchema.safeParse({ estacionId, descripcion });
  if (!v.success) return { error: v.error.issues[0]?.message };
  await conContexto({ usuarioId: u.id }, async (tx) => {
    const i = await tx.incidencia.create({ data: { estacionId: v.data.estacionId, reportadaPorId: u.id, descripcion: v.data.descripcion } });
    await auditar(tx, { usuarioId: u.id, accion: "FALLA_REPORTADA", entidad: "estacion", entidadId: v.data.estacionId, detalles: { incidenciaId: i.id } });
  });
  refrescar();
  return { ok: true, mensaje: "Falla reportada. Gracias por avisar." };
}

/** Administrador: resolver una incidencia registrando el mantenimiento realizado. */
export async function resolverIncidencia(form: FormData) {
  const u = await exigirAdmin();
  const incidenciaId = z.string().uuid().parse(form.get("incidenciaId"));
  const detalle = z.string().trim().min(3).max(1000).parse(form.get("detalle"));
  await conContexto({ usuarioId: u.id }, async (tx) => {
    const ahora = new Date();
    const inc = await tx.incidencia.update({ where: { id: incidenciaId }, data: { estado: "RESUELTA", resueltaEn: ahora } });
    await tx.mantenimiento.create({ data: { estacionId: inc.estacionId, incidenciaId, realizadoPorId: u.id, descripcion: detalle, finEn: ahora } });
    await auditar(tx, { usuarioId: u.id, accion: "INCIDENCIA_RESUELTA", entidad: "estacion", entidadId: inc.estacionId, detalles: { incidenciaId, detalle } });
  });
  revalidatePath("/inventario", "layout");
  refrescar();
}
