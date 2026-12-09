"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPersonal, exigirUsuario } from "@/lib/auth/sesion";
import { auditar } from "@/lib/auditoria";
import { conContexto } from "@/lib/db";
import {
  asignacionSchema,
  cambioEstadoSchema,
  comentarioSchema,
  ESTADO_INCIDENCIA,
  estadosPrevios,
  puedeTransicionar,
} from "@/lib/incidencias";
import type { EstadoAccion } from "./laboratorio";

function refrescar() {
  revalidatePath("/laboratorio");
  revalidatePath("/");
  revalidatePath("/incidencias", "layout");
  revalidatePath("/inventario", "layout");
}

/** Valor de texto de un campo de formulario (los archivos y los campos ausentes dan undefined). */
function campo(form: FormData, nombre: string): string | undefined {
  const v = form.get(nombre);
  return typeof v === "string" ? v : undefined;
}

const fallaSchema = z.object({
  estacionId: z.string().uuid(),
  componenteId: z.string().uuid().nullish(),
  descripcion: z.string().trim().min(5, "Describe brevemente la falla (mínimo 5 caracteres).").max(1000),
});

/**
 * Cualquier usuario (incluido el estudiante) reporta una falla; opcionalmente indica el componente
 * afectado, que debe estar instalado hoy en esa computadora.
 * El reporte inicial no genera un evento: la línea de tiempo lo deriva de la propia incidencia.
 */
export async function reportarFalla(estacionId: string, descripcion: string, componenteId?: string | null): Promise<EstadoAccion> {
  const u = await exigirUsuario();
  const v = fallaSchema.safeParse({ estacionId, descripcion, componenteId });
  if (!v.success) return { error: v.error.issues[0]?.message };
  const r = await conContexto({ usuarioId: u.id }, async (tx): Promise<EstadoAccion | null> => {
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
  return { ok: true, mensaje: "Falla reportada. Gracias por avisar." };
}

/** Formulario de la ficha técnica: reportar una falla indicando, si se conoce, el componente. */
export async function reportarFallaFicha(_: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  const componente = String(form.get("componenteId") ?? "");
  return reportarFalla(String(form.get("estacionId") ?? ""), String(form.get("descripcion") ?? ""), componente || null);
}

/**
 * Personal: pasa la incidencia a EN_PROCESO o a RESUELTA. Al resolver se registra el mantenimiento.
 * El UPDATE está condicionado al estado previo, así dos personas no pueden aplicar la misma transición a la vez.
 * Pensada para useActionState: (estadoPrevio, formData).
 */
export async function cambiarEstadoIncidencia(_previo: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  const u = await exigirPersonal();
  const v = cambioEstadoSchema.safeParse({
    incidenciaId: campo(form, "incidenciaId"),
    estado: campo(form, "estado"),
    detalle: campo(form, "detalle"),
  });
  if (!v.success) return { error: v.error.issues[0]?.message };
  const { incidenciaId, estado, detalle } = v.data;

  const resultado = await conContexto({ usuarioId: u.id }, async (tx): Promise<EstadoAccion> => {
    const inc = await tx.incidencia.findUnique({
      where: { id: incidenciaId },
      select: { estado: true, estacionId: true, asignadaAId: true },
    });
    if (!inc) return { error: "La incidencia no existe." };
    if (!puedeTransicionar(inc.estado, estado)) {
      return { error: `No se puede pasar de «${ESTADO_INCIDENCIA[inc.estado]}» a «${ESTADO_INCIDENCIA[estado]}».` };
    }
    const ahora = new Date();
    const r = await tx.incidencia.updateMany({
      where: { id: incidenciaId, estado: { in: estadosPrevios(estado) } },
      data: {
        estado,
        actualizadaEn: ahora,
        ...(estado === "RESUELTA" ? { resueltaEn: ahora, solucion: detalle ?? null } : {}),
        // Quien atiende la incidencia queda como responsable si nadie la tenía.
        ...(inc.asignadaAId ? {} : { asignadaAId: u.id }),
      },
    });
    if (r.count === 0) return { error: "Otra persona acaba de cambiar esta incidencia. Actualiza la página." };

    await tx.incidenciaEvento.create({
      data: { incidenciaId, usuarioId: u.id, tipo: "ESTADO", estadoAnterior: inc.estado, estadoNuevo: estado, comentario: detalle || null },
    });
    if (estado === "RESUELTA") {
      // Cierra cualquier atención abierta y registra el mantenimiento con la solución aplicada.
      await tx.mantenimiento.updateMany({ where: { incidenciaId, finEn: null }, data: { finEn: ahora } });
      await tx.mantenimiento.create({
        data: { estacionId: inc.estacionId, incidenciaId, realizadoPorId: u.id, descripcion: detalle ?? "", finEn: ahora },
      });
    }
    await auditar(tx, {
      usuarioId: u.id,
      accion: estado === "RESUELTA" ? "INCIDENCIA_RESUELTA" : "INCIDENCIA_EN_PROCESO",
      entidad: "estacion",
      entidadId: inc.estacionId,
      detalles: { incidenciaId, estadoAnterior: inc.estado, detalle: detalle ?? null },
    });
    return { ok: true, mensaje: estado === "RESUELTA" ? "Incidencia resuelta y mantenimiento registrado." : "La incidencia quedó en proceso." };
  });

  if (resultado.ok) refrescar();
  return resultado;
}

/** Personal: agrega un comentario a la línea de tiempo (también en incidencias ya resueltas). */
export async function comentarIncidencia(_previo: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  const u = await exigirPersonal();
  const v = comentarioSchema.safeParse({ incidenciaId: campo(form, "incidenciaId"), comentario: campo(form, "comentario") });
  if (!v.success) return { error: v.error.issues[0]?.message };
  const { incidenciaId, comentario } = v.data;

  const resultado = await conContexto({ usuarioId: u.id }, async (tx): Promise<EstadoAccion> => {
    const inc = await tx.incidencia.findUnique({ where: { id: incidenciaId }, select: { estacionId: true } });
    if (!inc) return { error: "La incidencia no existe." };
    await tx.incidenciaEvento.create({ data: { incidenciaId, usuarioId: u.id, tipo: "COMENTARIO", comentario } });
    await tx.incidencia.update({ where: { id: incidenciaId }, data: { actualizadaEn: new Date() }, select: { id: true } });
    await auditar(tx, { usuarioId: u.id, accion: "INCIDENCIA_COMENTADA", entidad: "estacion", entidadId: inc.estacionId, detalles: { incidenciaId } });
    return { ok: true, mensaje: "Comentario agregado." };
  });

  if (resultado.ok) refrescar();
  return resultado;
}

/**
 * Personal: asigna o libera la incidencia. Un ingeniero solo puede asignársela a sí mismo
 * (no puede listar a otras personas por RLS); el administrador puede asignarla a cualquier personal activo.
 */
export async function asignarIncidencia(_previo: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  const u = await exigirPersonal();
  const v = asignacionSchema.safeParse({ incidenciaId: campo(form, "incidenciaId"), asignadaAId: campo(form, "asignadaAId") ?? "" });
  if (!v.success) return { error: v.error.issues[0]?.message };
  const { incidenciaId, asignadaAId: destino } = v.data;
  if (destino && destino !== u.id && u.rol !== "ADMINISTRADOR") {
    return { error: "Solo puedes asignarte la incidencia a ti mismo." };
  }

  const resultado = await conContexto({ usuarioId: u.id }, async (tx): Promise<EstadoAccion> => {
    const inc = await tx.incidencia.findUnique({ where: { id: incidenciaId }, select: { estado: true, estacionId: true, asignadaAId: true } });
    if (!inc) return { error: "La incidencia no existe." };
    if (inc.estado === "RESUELTA") return { error: "La incidencia ya está resuelta." };
    if (inc.asignadaAId === destino) return { error: "No hay cambios que guardar." };

    let nombreDestino = u.nombre;
    if (destino && destino !== u.id) {
      const persona = await tx.usuario.findFirst({
        where: { id: destino, activo: true, rol: { in: ["ADMINISTRADOR", "INGENIERO"] } },
        select: { nombre: true },
      });
      if (!persona) return { error: "Solo se puede asignar a personal activo (administrador o ingeniero)." };
      nombreDestino = persona.nombre;
    }

    await tx.incidencia.update({ where: { id: incidenciaId }, data: { asignadaAId: destino, actualizadaEn: new Date() }, select: { id: true } });
    await tx.incidenciaEvento.create({
      data: { incidenciaId, usuarioId: u.id, tipo: "ASIGNACION", comentario: destino ? `Asignada a ${nombreDestino}` : "Asignación retirada" },
    });
    await auditar(tx, {
      usuarioId: u.id,
      accion: "INCIDENCIA_ASIGNADA",
      entidad: "estacion",
      entidadId: inc.estacionId,
      detalles: { incidenciaId, asignadaAId: destino },
    });
    return { ok: true, mensaje: destino ? "Incidencia asignada." : "Asignación retirada." };
  });

  if (resultado.ok) refrescar();
  return resultado;
}
