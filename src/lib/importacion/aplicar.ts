import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { Analisis, EquipoPlan, Hallazgo } from "./inventario";

type Tx = Prisma.TransactionClient;

export type Cambio = { entidad: "equipo" | "componente" | "mobiliario"; clave: string; accion: "creado" | "completado" | "sin_cambios" | "conflicto" | "omitido"; detalle?: string };

export type ResultadoImportacion = {
  importacionId: string;
  archivoSha256: string;
  conteo: Record<Cambio["entidad"], Record<Cambio["accion"], number>>;
  cambios: Cambio[];
};

export const sha256 = (buf: Buffer) => createHash("sha256").update(buf).digest("hex");

const MOTIVO = "Importación del inventario (Excel)";

/**
 * Completa campos vacíos sin sobrescribir lo que ya tiene la base de datos: si un dato se
 * corrigió desde la interfaz, una nueva importación no lo revierte (queda como conflicto).
 */
function completar<T extends Record<string, unknown>>(actual: T, nuevo: Partial<T>, campos: (keyof T)[]) {
  const datos: Partial<T> = {};
  const conflictos: string[] = [];
  for (const k of campos) {
    const v = nuevo[k];
    if (v === null || v === undefined || v === "") continue;
    const a = actual[k];
    if (a === null || a === undefined || a === "") datos[k] = v;
    else if (a !== v) conflictos.push(`${String(k)}: en el sistema «${String(a)}», en el Excel «${String(v)}»`);
  }
  return { datos, conflictos };
}

async function aplicarEquipo(tx: Tx, e: EquipoPlan, labId: string, usuarioId: string | null, cambios: Cambio[]) {
  let est = await tx.estacion.findUnique({ where: { codigo: e.codigo } });
  if (!est) {
    if (e.codigoPatrimonial) {
      const otro = await tx.estacion.findUnique({ where: { codigoPatrimonial: e.codigoPatrimonial }, select: { codigo: true } });
      if (otro) {
        cambios.push({ entidad: "equipo", clave: e.codigo, accion: "omitido", detalle: `El código ${e.codigoPatrimonial} ya pertenece a ${otro.codigo}.` });
        return;
      }
    }
    est = await tx.estacion.create({
      data: {
        codigo: e.codigo,
        nombre: e.nombre,
        laboratorioId: labId,
        numeroCaja: e.numeroCaja,
        codigoPatrimonial: e.codigoPatrimonial,
        categoria: e.categoria,
        notas: e.notas?.slice(0, 1000) ?? null,
        procedencia: e.procedencia.slice(0, 200),
      },
    });
    cambios.push({ entidad: "equipo", clave: e.codigo, accion: "creado" });
  } else {
    const { datos, conflictos } = completar(est, { numeroCaja: e.numeroCaja, codigoPatrimonial: e.codigoPatrimonial, notas: e.notas?.slice(0, 1000) ?? null, procedencia: e.procedencia.slice(0, 200) }, ["numeroCaja", "codigoPatrimonial", "notas", "procedencia"]);
    if (Object.keys(datos).length) await tx.estacion.update({ where: { id: est.id }, data: datos as Prisma.EstacionUncheckedUpdateInput });
    cambios.push({
      entidad: "equipo",
      clave: e.codigo,
      accion: conflictos.length ? "conflicto" : Object.keys(datos).length ? "completado" : "sin_cambios",
      detalle: conflictos.join("; ") || undefined,
    });
  }

  for (const c of e.componentes) {
    const existente = await tx.componente.findUnique({ where: { claveImportacion: c.clave } });
    if (!existente) {
      if (c.codigoPatrimonial) {
        const otro = await tx.componente.findUnique({ where: { codigoPatrimonial: c.codigoPatrimonial }, select: { id: true } });
        if (otro) {
          cambios.push({ entidad: "componente", clave: c.clave, accion: "omitido", detalle: `El código ${c.codigoPatrimonial} ya está registrado en otro componente.` });
          continue;
        }
      }
      const comp = await tx.componente.create({
        data: {
          tipo: c.tipo,
          codigoPatrimonial: c.codigoPatrimonial,
          numeroSerie: c.numeroSerie,
          numeroParte: c.numeroParte,
          descripcion: c.descripcion,
          pendiente: c.pendiente,
          notaPendiente: c.notaPendiente,
          porVerificar: c.porVerificar,
          notaVerificacion: c.notaVerificacion,
          claveImportacion: c.clave,
          detalles: { columnaExcel: c.columna, equipo: e.codigo },
        },
      });
      await tx.asignacionComponente.create({ data: { componenteId: comp.id, estacionId: est.id, usuarioId, motivo: MOTIVO } });
      cambios.push({ entidad: "componente", clave: c.clave, accion: "creado" });
    } else {
      const { datos, conflictos } = completar(existente, { codigoPatrimonial: c.codigoPatrimonial, numeroSerie: c.numeroSerie, numeroParte: c.numeroParte }, ["codigoPatrimonial", "numeroSerie", "numeroParte"]);
      const tieneCodigo = Boolean(existente.codigoPatrimonial || existente.numeroSerie || datos.codigoPatrimonial || datos.numeroSerie);
      // Si el Excel ahora trae el código que faltaba, el componente deja de estar pendiente.
      if (existente.pendiente && tieneCodigo && !c.pendiente) Object.assign(datos, { pendiente: false, notaPendiente: null });
      if (Object.keys(datos).length) await tx.componente.update({ where: { id: existente.id }, data: datos as Prisma.ComponenteUncheckedUpdateInput });
      cambios.push({
        entidad: "componente",
        clave: c.clave,
        accion: conflictos.length ? "conflicto" : Object.keys(datos).length ? "completado" : "sin_cambios",
        detalle: conflictos.join("; ") || undefined,
      });
    }
  }
}

/**
 * Aplica el análisis dentro de la transacción recibida. Es idempotente: cada registro tiene
 * una clave estable (código del equipo o clave de importación), por lo que una segunda
 * ejecución no duplica nada y solo completa datos vacíos.
 */
export async function aplicarImportacion(
  tx: Tx,
  a: Analisis,
  opciones: { archivoNombre: string; archivoSha256: string; usuarioId: string | null },
): Promise<ResultadoImportacion> {
  if (a.resumen.errores > 0) throw new Error("El libro tiene errores: corríjalos antes de importar.");
  const lab = await tx.laboratorio.findFirst({ orderBy: { creadoEn: "asc" } });
  if (!lab) throw new Error("No existe un laboratorio registrado.");
  const cambios: Cambio[] = [];

  for (const e of a.equipos) await aplicarEquipo(tx, e, lab.id, opciones.usuarioId, cambios);

  for (const m of a.mobiliario) {
    const existente = await tx.mobiliario.findUnique({ where: { claveImportacion: m.clave } });
    if (!existente) {
      const otro = await tx.mobiliario.findUnique({ where: { codigoPatrimonial: m.codigoPatrimonial }, select: { id: true } });
      if (otro) {
        cambios.push({ entidad: "mobiliario", clave: m.clave, accion: "omitido", detalle: "Código ya registrado manualmente." });
        continue;
      }
      await tx.mobiliario.create({
        data: { tipo: "SILLA", codigoPatrimonial: m.codigoPatrimonial, numeroOriginal: m.numeroOriginal, procedencia: m.procedencia.slice(0, 200), claveImportacion: m.clave, laboratorioId: lab.id },
      });
      cambios.push({ entidad: "mobiliario", clave: m.clave, accion: "creado" });
    } else {
      const { datos, conflictos } = completar(existente, { numeroOriginal: m.numeroOriginal }, ["numeroOriginal"]);
      if (Object.keys(datos).length) await tx.mobiliario.update({ where: { id: existente.id }, data: datos as Prisma.MobiliarioUncheckedUpdateInput });
      cambios.push({ entidad: "mobiliario", clave: m.clave, accion: conflictos.length ? "conflicto" : Object.keys(datos).length ? "completado" : "sin_cambios", detalle: conflictos.join("; ") || undefined });
    }
  }

  const conteo = { equipo: vacio(), componente: vacio(), mobiliario: vacio() };
  for (const c of cambios) conteo[c.entidad][c.accion]++;

  const informe = {
    hallazgos: a.hallazgos as unknown as Prisma.InputJsonValue,
    cambios: cambios.filter((c) => c.accion !== "sin_cambios") as unknown as Prisma.InputJsonValue,
    verificacion: a.verificacion as unknown as Prisma.InputJsonValue,
    filasOrigen: a.filasOrigen,
  };
  const importacion = await tx.importacionInventario.create({
    data: {
      archivoNombre: opciones.archivoNombre.slice(0, 200),
      archivoSha256: opciones.archivoSha256,
      usuarioId: opciones.usuarioId,
      resumen: { ...a.resumen, conteo } as unknown as Prisma.InputJsonValue,
      informe: informe as Prisma.InputJsonValue,
    },
  });
  // createMany: la auditoría no es legible para quien la escribe en contexto de mantenimiento.
  await tx.auditoria.createMany({
    data: [
      {
        usuarioId: opciones.usuarioId,
        accion: "INVENTARIO_IMPORTADO",
        entidad: "importacion_inventario",
        entidadId: importacion.id,
        detalles: { archivo: opciones.archivoNombre, sha256: opciones.archivoSha256, conteo } as unknown as Prisma.InputJsonValue,
      },
    ],
  });
  return { importacionId: importacion.id, archivoSha256: opciones.archivoSha256, conteo, cambios };
}

function vacio(): Record<Cambio["accion"], number> {
  return { creado: 0, completado: 0, sin_cambios: 0, conflicto: 0, omitido: 0 };
}

/** Hallazgos agrupados para mostrar en pantalla o en el informe. */
export function agruparHallazgos(h: Hallazgo[]) {
  return { errores: h.filter((x) => x.nivel === "error"), advertencias: h.filter((x) => x.nivel === "advertencia"), info: h.filter((x) => x.nivel === "info") };
}
