"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPersonal, exigirUsuario } from "@/lib/auth/sesion";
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
    const liberadas = await tx.sesionUso.updateMany({ where: { usuarioId: u.id, finEn: null }, data: { finEn: ahora, cerradaPor: "SALIDA" } });
    const s = await tx.sesionLaboratorio.updateMany({ where: { usuarioId: u.id, salidaEn: null }, data: { salidaEn: ahora } });
    if (s.count > 0) await auditar(tx, { usuarioId: u.id, accion: "SALIDA_LABORATORIO", entidad: "sesion_laboratorio", detalles: { estacionesLiberadas: liberadas.count } });
    return s.count;
  });
  refrescar();
  return n > 0 ? { ok: true, mensaje: "Salida registrada. Estaciones liberadas." } : { error: "No tienes una entrada abierta." };
}

const idsSchema = z.array(z.string().uuid()).min(1, "Selecciona al menos una computadora.").max(10);

/** ACC-05: estaciones simultáneas por rol (docs/CONTRATOS.md §4). */
const MAXIMO_POR_ROL: Record<string, number> = { ADMINISTRADOR: 10, INGENIERO: 10, ESTUDIANTE: 1 };
const UNA_ESTACION = "Como estudiante solo puedes usar una computadora a la vez. Libera la que tienes para elegir otra.";

/** Texto completo de un error de Prisma o de PostgreSQL (incluye el mensaje del trigger). */
function textoError(e: unknown): string {
  const meta = (e as { meta?: unknown })?.meta;
  return `${e instanceof Error ? e.message : ""} ${meta ? JSON.stringify(meta) : ""}`;
}

/**
 * Registra la utilización de una o varias estaciones. Una estación no puede ocuparse dos veces.
 * Un ESTUDIANTE usa una sola a la vez: se valida aquí y, además, con un trigger en la base de datos.
 */
export async function usarEstaciones(ids: string[]): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  const v = idsSchema.safeParse(ids);
  if (!v.success) return { error: v.error.issues[0]?.message };
  const maximo = MAXIMO_POR_ROL[u.rol] ?? 1;
  if (v.data.length > maximo) return { error: u.rol === "ESTUDIANTE" ? UNA_ESTACION : `Puedes usar hasta ${maximo} computadoras a la vez.` };
  try {
    await conContexto({ usuarioId: u.id }, async (tx) => {
      const sesion = await tx.sesionLaboratorio.findFirst({ where: { usuarioId: u.id, salidaEn: null } });
      if (!sesion) throw new Error("SIN_ENTRADA");
      if (u.rol === "ESTUDIANTE" && (await tx.sesionUso.count({ where: { usuarioId: u.id, finEn: null } })) > 0) throw new Error("UNA_ESTACION");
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
    if (textoError(e).includes("UNA_ESTACION")) return { error: UNA_ESTACION };
    if (e instanceof Error && e.message === "SIN_ENTRADA") return { error: "Primero registra tu entrada al laboratorio." };
    if (e instanceof Error && e.message.startsWith("NO_DISPONIBLE:")) return { error: `La estación ${e.message.split(":")[1]} no está disponible.` };
    if (e instanceof Error && e.message === "NO_ENCONTRADA") return { error: "Estación no válida." };
    throw e;
  }
  refrescar();
  return { ok: true, mensaje: "Utilización registrada." };
}

export async function liberarEstacion(usoId: string, observaciones?: string): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  const id = z.string().uuid().parse(usoId);
  const obs = z.string().trim().max(300, "Las observaciones admiten hasta 300 caracteres.").optional().safeParse(observaciones);
  if (!obs.success) return { error: obs.error.issues[0]?.message };
  const n = await conContexto({ usuarioId: u.id }, async (tx) => {
    const r = await tx.sesionUso.updateMany({
      where: { id, usuarioId: u.id, finEn: null },
      data: { finEn: new Date(), cerradaPor: "USUARIO", ...(obs.data ? { observaciones: obs.data } : {}) },
    });
    if (r.count) await auditar(tx, { usuarioId: u.id, accion: "ESTACION_LIBERADA", entidad: "sesion_uso", entidadId: id });
    return r.count;
  });
  refrescar();
  return n ? { ok: true, mensaje: "Estación liberada." } : { error: "No se encontró el uso activo." };
}

const cierreSchema = z.object({
  usoId: z.string().uuid(),
  motivo: z.string().trim().min(3, "Indica el motivo del cierre (mínimo 3 caracteres).").max(300),
});

/** ACC-05: el personal cierra la sesión de uso de otra persona indicando un motivo (auditado). */
export async function cerrarUsoAjeno(usoId: string, motivo: string): Promise<EstadoAccion> {
  const u = await exigirPersonal();
  const v = cierreSchema.safeParse({ usoId, motivo });
  if (!v.success) return { error: v.error.issues[0]?.message };
  const n = await conContexto({ usuarioId: u.id }, async (tx) => {
    const uso = await tx.sesionUso.findFirst({ where: { id: v.data.usoId, finEn: null }, select: { usuarioId: true, estacion: { select: { codigo: true } } } });
    if (!uso) return 0;
    const r = await tx.sesionUso.updateMany({
      where: { id: v.data.usoId, finEn: null },
      data: { finEn: new Date(), cerradaPor: "ADMIN", motivoCierre: v.data.motivo },
    });
    if (r.count) {
      await auditar(tx, {
        usuarioId: u.id,
        accion: "USO_CERRADO_POR_PERSONAL",
        entidad: "sesion_uso",
        entidadId: v.data.usoId,
        detalles: { estacion: uso.estacion.codigo, usuarioAfectado: uso.usuarioId, motivo: v.data.motivo },
      });
    }
    return r.count;
  });
  refrescar();
  return n ? { ok: true, mensaje: "Sesión de uso cerrada." } : { error: "La sesión ya estaba cerrada." };
}

const fallaSchema = z.object({
  estacionId: z.string().uuid(),
  componenteId: z.string().uuid().nullish(),
  descripcion: z.string().trim().min(5, "Describe brevemente la falla (mínimo 5 caracteres).").max(1000),
});

export async function reportarFalla(estacionId: string, descripcion: string, componenteId?: string | null): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  const v = fallaSchema.safeParse({ estacionId, descripcion, componenteId });
  if (!v.success) return { error: v.error.issues[0]?.message };
  const r = await conContexto({ usuarioId: u.id }, async (tx) => {
    // El componente afectado (opcional) debe estar instalado hoy en esa computadora.
    if (v.data.componenteId) {
      const instalado = await tx.asignacionComponente.count({ where: { componenteId: v.data.componenteId, estacionId: v.data.estacionId, retiradoEn: null } });
      if (!instalado) return { error: "El componente indicado no pertenece a esta computadora." };
    }
    const i = await tx.incidencia.create({
      data: { estacionId: v.data.estacionId, reportadaPorId: u.id, descripcion: v.data.descripcion, componenteId: v.data.componenteId ?? null },
    });
    await auditar(tx, { usuarioId: u.id, accion: "FALLA_REPORTADA", entidad: "estacion", entidadId: v.data.estacionId, detalles: { incidenciaId: i.id, componenteId: v.data.componenteId ?? null } });
    return null;
  });
  if (r) return r;
  refrescar();
  revalidatePath("/inventario", "layout");
  return { ok: true, mensaje: "Falla reportada. Gracias por avisar." };
}

/** Formulario de la ficha técnica: reportar una falla indicando, si se conoce, el componente. */
export async function reportarFallaFicha(_: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  const componente = String(form.get("componenteId") ?? "");
  return reportarFalla(String(form.get("estacionId") ?? ""), String(form.get("descripcion") ?? ""), componente || null);
}

/** Personal (administración o ingeniería): la incidencia pasa a «en proceso» y se registra quién la atiende. */
export async function atenderIncidencia(form: FormData) {
  const u = await exigirPersonal();
  const incidenciaId = z.string().uuid().parse(form.get("incidenciaId"));
  await conContexto({ usuarioId: u.id }, async (tx) => {
    const inc = await tx.incidencia.update({ where: { id: incidenciaId, estado: "ABIERTA" }, data: { estado: "EN_PROCESO" } });
    await tx.mantenimiento.create({ data: { estacionId: inc.estacionId, incidenciaId, realizadoPorId: u.id, descripcion: "Atención iniciada" } });
    await auditar(tx, { usuarioId: u.id, accion: "INCIDENCIA_EN_PROCESO", entidad: "estacion", entidadId: inc.estacionId, detalles: { incidenciaId } });
  });
  revalidatePath("/inventario", "layout");
  refrescar();
}

/** Personal: resolver una incidencia registrando la solución aplicada (queda como mantenimiento). */
export async function resolverIncidencia(form: FormData) {
  const u = await exigirPersonal();
  const incidenciaId = z.string().uuid().parse(form.get("incidenciaId"));
  const detalle = z.string().trim().min(3).max(1000).parse(form.get("detalle"));
  await conContexto({ usuarioId: u.id }, async (tx) => {
    const ahora = new Date();
    const inc = await tx.incidencia.update({ where: { id: incidenciaId, estado: { not: "RESUELTA" } }, data: { estado: "RESUELTA", resueltaEn: ahora, solucion: detalle } });
    // Cierra la atención abierta (si la hubo) y registra el mantenimiento con la solución.
    await tx.mantenimiento.updateMany({ where: { incidenciaId, finEn: null }, data: { finEn: ahora } });
    await tx.mantenimiento.create({ data: { estacionId: inc.estacionId, incidenciaId, realizadoPorId: u.id, descripcion: detalle, finEn: ahora } });
    await auditar(tx, { usuarioId: u.id, accion: "INCIDENCIA_RESUELTA", entidad: "estacion", entidadId: inc.estacionId, detalles: { incidenciaId, detalle } });
  });
  revalidatePath("/inventario", "layout");
  refrescar();
}
