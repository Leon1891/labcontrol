"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sesion";
import { auditar } from "@/lib/auditoria";
import { camposErrorUnico, conContexto, esErrorUnico, type Tx } from "@/lib/db";
import { cambiosDesdeCaptura, capturaSchema, TAMANO_MAXIMO_CAPTURA } from "@/lib/hardware";
import { MENSAJE_MARCADOR, sinMarcador } from "@/lib/codigos";
import {
  guardarCaptura,
  nuevoTokenCaptura,
  VIGENCIA_TOKEN_CAPTURA_MS,
} from "@/lib/capturas";

export type EstadoFormulario = {
  ok?: boolean;
  error?: string;
  errores?: Record<string, string>;
  mensaje?: string;
  token?: string;
  expira?: string;
  /** Valores enviados, para conservarlos en el formulario cuando hay errores. */
  valores?: Record<string, string>;
};

function valoresDe(form: FormData): Record<string, string> {
  const r: Record<string, string> = {};
  for (const [k, v] of form) {
    if (typeof v === "string" && !k.startsWith("$")) r[k] = v;
  }
  return r;
}

const opcional = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : null));

// Textos que describen un ESTADO y no un código («Pendiente», «Sin código»…): ver @/lib/codigos.

const codigoOpcional = z
  .string()
  .trim()
  .max(60)
  .optional()
  .transform((v) => (v ? v.toUpperCase() : null))
  .refine(
    // Se admiten espacios simples: los códigos institucionales reales los traen (p. ej. «INV. Z - 12345»).
    (v) => v === null || /^[A-Z0-9](?:[A-Z0-9._/-]| (?! ))*$/.test(v),
    "Solo letras, números, espacios simples y . _ / -",
  )
  .refine(sinMarcador, MENSAJE_MARCADOR);

const serieOpcional = opcional(120)
  .transform((v) => (v ? v.toUpperCase() : null))
  .refine(sinMarcador, MENSAJE_MARCADOR);

const numeroOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v) : null))
  .refine(
    (v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 10000),
    "Valor numérico inválido",
  );

class ErrorUbicado extends Error {}

const estacionSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  codigo: z
    .string()
    .trim()
    .min(1, "El identificador es obligatorio")
    .max(30)
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => /^[A-Z0-9][A-Z0-9-]*$/.test(v),
      "Use letras, números y guiones (ej. EST-40)",
    ),
  nombre: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  codigoPatrimonial: codigoOpcional,
  numeroSerie: opcional(120),
  numeroCaja: numeroOpcional.refine(
    (v) => v === null || (Number.isInteger(v) && v > 0),
    "Número de caja inválido",
  ),
  fabricante: opcional(120),
  modelo: opcional(120),
  estado: z.enum(["OPERATIVA", "FALLA", "MANTENIMIENTO", "BAJA"]),
  // La posición en el mapa NO se edita aquí: se gestiona en «Editar distribución» (con historial).
  categoria: z.enum(["LABORATORIO", "PRACTICAS"]).default("LABORATORIO"),
  notas: opcional(1000),
  esExterna: z.string().optional().transform((v) => v === "on"),
});

function erroresDe(e: z.ZodError) {
  const r: Record<string, string> = {};
  for (const i of e.issues) {
    r[String(i.path[0] ?? "general")] ??= i.message;
  }
  return r;
}

function mensajeDuplicado(
  e: unknown,
  entidad: "estación" | "componente",
): Record<string, string> {
  const campos = camposErrorUnico(e);

  if (
    campos.includes("codigo_patrimonial") ||
    campos.includes("codigoPatrimonial")
  ) {
    return {
      codigoPatrimonial: `Ya existe un ${
        entidad === "estación" ? "equipo" : "componente"
      } con ese código patrimonial.`,
    };
  }

  return { codigo: "Ya existe una estación con ese identificador." };
}

export async function guardarEstacion(
  _: EstadoFormulario,
  form: FormData,
): Promise<EstadoFormulario> {
  const u = await exigirAdmin();

  const valores = valoresDe(form);
  const v = estacionSchema.safeParse(Object.fromEntries(form));

  if (!v.success) {
    return {
      error: "Revisa los campos marcados.",
      errores: erroresDe(v.error),
      valores,
    };
  }

  const { id, esExterna, ...datos } = v.data;

  let codigo: string;

  try {
    codigo = await conContexto({ usuarioId: u.id }, async (tx) => {
      if (id) {
        const antes = await tx.estacion.findUniqueOrThrow({
          where: { id },
          include: { ubicaciones: { where: { hasta: null }, select: { id: true } } },
        });
        // Un equipo ubicado no puede cambiar de categoría ni pasar a externo: primero se
        // retira del mapa (así nunca queda un equipo de prácticas en una estación, ni al revés).
        if (antes.ubicaciones.length > 0 && (antes.categoria !== datos.categoria || esExterna)) {
          throw new ErrorUbicado();
        }

        const despues = await tx.estacion.update({
          where: { id },
          data: { ...datos, esExterna },
        });

        const cambios: Record<
          string,
          { antes: unknown; despues: unknown }
        > = {};

        for (const k of Object.keys(datos) as (keyof typeof datos)[]) {
          if (String(antes[k] ?? "") !== String(despues[k] ?? "")) {
            cambios[k] = {
              antes: antes[k],
              despues: despues[k],
            };
          }
        }

        if (Object.keys(cambios).length > 0) {
          await auditar(tx, {
            usuarioId: u.id,
            accion: "ESTACION_EDITADA",
            entidad: "estacion",
            entidadId: id,
            detalles: JSON.parse(JSON.stringify(cambios)),
          });
        }

        return despues.codigo;
      }

      const lab = esExterna
        ? null
        : await tx.laboratorio.findFirst({
            orderBy: { creadoEn: "asc" },
          });

      const creada = await tx.estacion.create({
        data: {
          ...datos,
          esExterna,
          laboratorioId: lab?.id ?? null,
        },
      });

      await auditar(tx, {
        usuarioId: u.id,
        accion: "ESTACION_REGISTRADA",
        entidad: "estacion",
        entidadId: creada.id,
        detalles: { codigo: creada.codigo },
      });

      return creada.codigo;
    });
  } catch (e) {
    if (e instanceof ErrorUbicado) {
      return {
        error: "El equipo está ubicado en el mapa: retíralo desde «Editar distribución» antes de cambiar su categoría o marcarlo como externo.",
        errores: { categoria: "Primero retira el equipo del mapa." },
        valores,
      };
    }
    if (esErrorUnico(e)) {
      return {
        error: "Código duplicado.",
        errores: mensajeDuplicado(e, "estación"),
        valores,
      };
    }

    console.error(e);

    return {
      error: "No se pudo guardar la estación.",
      valores,
    };
  }

  revalidatePath("/inventario");
  revalidatePath("/laboratorio");

  redirect(`/inventario/${encodeURIComponent(codigo)}?guardado=1`);
}

const componenteSchema = z.object({
  tipo: z.enum([
    "CPU",
    "MONITOR",
    "TECLADO",
    "MOUSE",
    "CABLE_ALIMENTACION",
    "CABLE_ADICIONAL",
    "ACCESORIO",
    "OTRO",
  ]),
  codigoPatrimonial: codigoOpcional,
  numeroSerie: serieOpcional,
  numeroParte: opcional(60),
  marca: opcional(80),
  modelo: opcional(120),
  descripcion: opcional(300),
  estacionId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export async function registrarComponente(
  _: EstadoFormulario,
  form: FormData,
): Promise<EstadoFormulario> {
  const u = await exigirAdmin();
  const valores = valoresDe(form);
  const v = componenteSchema.safeParse(Object.fromEntries(form));

  if (!v.success) {
    return {
      error: "Revisa los campos marcados.",
      errores: erroresDe(v.error),
      valores,
    };
  }

  const { estacionId, ...datos } = v.data;

  try {
    await conContexto({ usuarioId: u.id }, async (tx) => {
      const dup = await duplicadosComponente(tx, datos);
      if (Object.keys(dup).length) throw new ErrorDuplicado(dup);
      const c = await tx.componente.create({ data: { ...datos, actualizadoPorId: u.id } });

      await auditar(tx, {
        usuarioId: u.id,
        accion: "COMPONENTE_REGISTRADO",
        entidad: "componente",
        entidadId: c.id,
        detalles: { tipo: c.tipo, codigo: c.codigoPatrimonial },
      });

      if (estacionId) {
        await tx.asignacionComponente.create({
          data: {
            componenteId: c.id,
            estacionId,
            usuarioId: u.id,
            motivo: "Registro inicial",
          },
        });

        await auditar(tx, {
          usuarioId: u.id,
          accion: "COMPONENTE_ASIGNADO",
          entidad: "estacion",
          entidadId: estacionId,
          detalles: {
            componenteId: c.id,
            tipo: c.tipo,
            codigo: c.codigoPatrimonial,
          },
        });
      }
    });
  } catch (e) {
    if (e instanceof ErrorDuplicado) {
      return { error: "Código duplicado: no se guardó nada.", errores: e.errores, valores };
    }
    if (esErrorUnico(e)) {
      return {
        error: "Código duplicado.",
        errores: mensajeDuplicado(e, "componente"),
        valores,
      };
    }

    console.error(e);

    return {
      error: "No se pudo registrar el componente.",
      valores,
    };
  }

  revalidatePath("/inventario", "layout");

  return {
    ok: true,
    mensaje: "Componente registrado correctamente.",
  };
}

const editarComponenteSchema = z.object({
  id: z.string().uuid(),
  tipo: z.enum([
    "CPU",
    "MONITOR",
    "TECLADO",
    "MOUSE",
    "CABLE_ALIMENTACION",
    "CABLE_ADICIONAL",
    "ACCESORIO",
    "OTRO",
  ]),
  codigoPatrimonial: codigoOpcional,
  numeroSerie: serieOpcional,
  numeroParte: opcional(60),
  marca: opcional(80),
  modelo: opcional(120),
  descripcion: opcional(300),
  estado: z.enum(["OPERATIVO", "DANADO", "RETIRADO"]),
  /** Casilla «Pendiente de verificación»: el código existe pero falta confirmarlo físicamente. */
  porVerificar: z.string().optional().transform((v) => v === "on" || v === "1"),
  notaVerificacion: opcional(300),
});

/**
 * Comprueba ANTES de guardar que los códigos no pertenezcan a otro componente, para dar un
 * mensaje que indique dónde está registrado. La base de datos lo garantiza igualmente
 * (índices únicos de código patrimonial y de número de serie).
 */
async function duplicadosComponente(
  tx: Tx,
  datos: { codigoPatrimonial: string | null; numeroSerie: string | null },
  excluirId?: string,
): Promise<Record<string, string>> {
  const errores: Record<string, string> = {};
  const donde = async (id: string) => {
    const a = await tx.asignacionComponente.findFirst({ where: { componenteId: id, retiradoEn: null }, select: { estacion: { select: { codigo: true } } } });
    return a ? ` (instalado en ${a.estacion.codigo})` : " (sin asignar)";
  };
  if (datos.codigoPatrimonial) {
    const otro = await tx.componente.findFirst({ where: { codigoPatrimonial: datos.codigoPatrimonial, ...(excluirId ? { id: { not: excluirId } } : {}) }, select: { id: true } });
    if (otro) errores.codigoPatrimonial = `El código ${datos.codigoPatrimonial} ya pertenece a otro componente${await donde(otro.id)}.`;
    const equipo = await tx.estacion.findFirst({ where: { codigoPatrimonial: datos.codigoPatrimonial }, select: { codigo: true } });
    // El código del CPU puede coincidir legítimamente con el de su caja; otro componente no.
    if (!errores.codigoPatrimonial && equipo && !(await esCpuDe(tx, excluirId, equipo.codigo))) {
      errores.codigoPatrimonial = `El código ${datos.codigoPatrimonial} es el código de inventario del equipo ${equipo.codigo}.`;
    }
  }
  if (datos.numeroSerie) {
    const otro = await tx.componente.findFirst({
      where: { numeroSerie: { equals: datos.numeroSerie, mode: "insensitive" }, ...(excluirId ? { id: { not: excluirId } } : {}) },
      select: { id: true },
    });
    if (otro) errores.numeroSerie = `Ese número de serie ya está registrado en otro componente${await donde(otro.id)}.`;
  }
  return errores;
}

/** true si el componente es el CPU instalado en el equipo indicado. */
async function esCpuDe(tx: Tx, componenteId: string | undefined, equipo: string) {
  if (!componenteId) return false;
  const n = await tx.asignacionComponente.count({ where: { componenteId, retiradoEn: null, estacion: { codigo: equipo }, componente: { tipo: "CPU" } } });
  return n > 0;
}

class ErrorDuplicado extends Error {
  constructor(public errores: Record<string, string>) {
    super("duplicado");
  }
}

export async function editarComponente(
  _: EstadoFormulario,
  form: FormData,
): Promise<EstadoFormulario> {
  const u = await exigirAdmin();
  const valores = valoresDe(form);
  const v = editarComponenteSchema.safeParse(Object.fromEntries(form));

  if (!v.success) {
    return {
      error: "Revisa los campos marcados.",
      errores: erroresDe(v.error),
      valores,
    };
  }

  const { id, tipo, ...datos } = v.data;

  try {
    await conContexto({ usuarioId: u.id }, async (tx) => {
      const anterior = await tx.componente.findUniqueOrThrow({
        where: { id },
      });
      const dup = await duplicadosComponente(tx, datos, id);
      if (Object.keys(dup).length) throw new ErrorDuplicado(dup);

      const actualizado = await tx.componente.update({
        where: { id },
        data: {
          ...datos,
          tipo,
          actualizadoPorId: u.id,
        },
      });

      const cambios: Record<
        string,
        { antes: unknown; despues: unknown }
      > = {};

      for (const campo of Object.keys(datos) as (keyof typeof datos)[]) {
        if (
          String(anterior[campo] ?? "") !==
          String(actualizado[campo] ?? "")
        ) {
          cambios[campo] = {
            antes: anterior[campo],
            despues: actualizado[campo],
          };
        }
      }

      if (anterior.tipo !== actualizado.tipo) {
        cambios.tipo = {
          antes: anterior.tipo,
          despues: actualizado.tipo,
        };
      }

      if (Object.keys(cambios).length > 0) {
        await auditar(tx, {
          usuarioId: u.id,
          accion: "COMPONENTE_EDITADO",
          entidad: "componente",
          entidadId: id,
          detalles: JSON.parse(JSON.stringify(cambios)),
        });
      }
    });
  } catch (e) {
    if (e instanceof ErrorDuplicado) {
      return { error: "Código duplicado: no se guardó nada.", errores: e.errores, valores };
    }
    if (esErrorUnico(e)) {
      const campos = camposErrorUnico(e);
      return {
        error: "Código duplicado: no se guardó nada.",
        errores: campos.includes("serie") ? { numeroSerie: "Ese número de serie ya está registrado." } : { codigoPatrimonial: "El código patrimonial ya pertenece a otro componente." },
        valores,
      };
    }

    console.error("Error al editar componente:", e);

    return {
      error: "No se pudo actualizar el componente.",
      valores,
    };
  }

  // "layout" revalida /inventario y todas sus subpáginas, incluida la lista de componentes.
  revalidatePath("/inventario", "layout");

  return {
    ok: true,
    mensaje: "Cambios guardados. Los indicadores del inventario ya se actualizaron.",
  };
}

const asignacionSchema = z.object({
  componenteId: z.string().uuid("Seleccione un componente"),
  estacionId: z.string().uuid("Seleccione una estación"),
  motivo: z.string().trim().min(3, "Indique el motivo").max(300),
});

/** Asocia o sustituye un componente: cierra la asignación anterior y conserva el historial. */
export async function asignarComponente(
  _: EstadoFormulario,
  form: FormData,
): Promise<EstadoFormulario> {
  const u = await exigirAdmin();
  const v = asignacionSchema.safeParse(Object.fromEntries(form));

  if (!v.success) {
    return {
      error: "Revisa los campos.",
      errores: erroresDe(v.error),
    };
  }

  const { componenteId, estacionId, motivo } = v.data;

  try {
    await conContexto({ usuarioId: u.id }, async (tx) => {
      const previa = await tx.asignacionComponente.findFirst({
        where: { componenteId, retiradoEn: null },
      });

      if (previa?.estacionId === estacionId) {
        throw new Error("MISMA_ESTACION");
      }

      if (previa) {
        await tx.asignacionComponente.update({
          where: { id: previa.id },
          data: { retiradoEn: new Date() },
        });

        await auditar(tx, {
          usuarioId: u.id,
          accion: "COMPONENTE_RETIRADO",
          entidad: "estacion",
          entidadId: previa.estacionId,
          detalles: { componenteId, motivo },
        });
      }

      await tx.asignacionComponente.create({
        data: { componenteId, estacionId, usuarioId: u.id, motivo },
      });

      await auditar(tx, {
        usuarioId: u.id,
        accion: "COMPONENTE_ASIGNADO",
        entidad: "estacion",
        entidadId: estacionId,
        detalles: {
          componenteId,
          motivo,
          desde: previa?.estacionId ?? null,
        },
      });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "MISMA_ESTACION") {
      return {
        error: "El componente ya está asignado a esa estación.",
      };
    }

    if (esErrorUnico(e)) {
      return {
        error: "El componente ya tiene una asignación activa.",
      };
    }

    console.error(e);

    return {
      error: "No se pudo asignar el componente.",
    };
  }

  revalidatePath("/inventario", "layout");

  return {
    ok: true,
    mensaje: "Asignación registrada.",
  };
}

export async function retirarComponente(form: FormData) {
  const u = await exigirAdmin();
  const asignacionId = z.string().uuid().parse(form.get("asignacionId"));

  await conContexto({ usuarioId: u.id }, async (tx) => {
    const a = await tx.asignacionComponente.update({
      where: { id: asignacionId, retiradoEn: null },
      data: { retiradoEn: new Date() },
    });

    await auditar(tx, {
      usuarioId: u.id,
      accion: "COMPONENTE_RETIRADO",
      entidad: "estacion",
      entidadId: a.estacionId,
      detalles: { componenteId: a.componenteId },
    });
  });

  revalidatePath("/inventario", "layout");
}

/** Autorización temporal (30 min, un solo uso) para enviar una captura desde la estación. */
export async function generarTokenCaptura(
  _: EstadoFormulario,
  form: FormData,
): Promise<EstadoFormulario> {
  const u = await exigirAdmin();
  const estacionId = z.string().uuid().parse(form.get("estacionId"));
  const { token, hash } = nuevoTokenCaptura();
  const expiraEn = new Date(Date.now() + VIGENCIA_TOKEN_CAPTURA_MS);

  await conContexto({ usuarioId: u.id }, async (tx) => {
    await tx.tokenCaptura.create({
      data: {
        estacionId,
        tokenHash: hash,
        creadoPorId: u.id,
        expiraEn,
      },
    });

    await auditar(tx, {
      usuarioId: u.id,
      accion: "TOKEN_CAPTURA_GENERADO",
      entidad: "estacion",
      entidadId: estacionId,
      detalles: { expiraEn: expiraEn.toISOString() },
    });
  });

  return {
    ok: true,
    token,
    expira: expiraEn.toISOString(),
  };
}

export async function importarCaptura(
  _: EstadoFormulario,
  form: FormData,
): Promise<EstadoFormulario> {
  const u = await exigirAdmin();
  const estacionId = z.string().uuid().parse(form.get("estacionId"));
  const archivo = form.get("archivo");

  if (!(archivo instanceof File) || archivo.size === 0) {
    return {
      error: "Seleccione el archivo JSON generado por el script.",
    };
  }

  if (archivo.size > TAMANO_MAXIMO_CAPTURA) {
    return {
      error: "El archivo excede el tamaño permitido (64 KB).",
    };
  }

  let json: unknown;

  try {
    json = JSON.parse((await archivo.text()).replace(/^\uFEFF/, ""));
  } catch {
    return {
      error: "El archivo no contiene JSON válido.",
    };
  }

  const v = capturaSchema.safeParse(json);

  if (!v.success) {
    return {
      error: "El archivo no corresponde al formato de captura de LabControl.",
    };
  }

  const r = await conContexto({ usuarioId: u.id }, (tx) =>
    guardarCaptura(tx, estacionId, v.data, "IMPORTACION", u.id),
  );

  revalidatePath("/inventario", "layout");

  return {
    ok: true,
    mensaje: r.cambioDetectado
      ? "Captura importada. Se detectaron cambios de hardware."
      : "Captura importada correctamente.",
  };
}

const estadoOperativoSchema = z.object({
  estacionId: z.string().uuid(),
  estado: z.enum(["OPERATIVA", "FALLA", "MANTENIMIENTO", "BAJA"]),
  motivo: z.string().trim().min(3, "Indica el motivo del cambio (mínimo 3 caracteres).").max(300),
});

/**
 * Administrador: cambia el estado OPERATIVO de una computadora (operativa, con falla, en
 * mantenimiento o fuera de servicio) sin tocar su inventario ni su ubicación. Queda auditado.
 * Una computadora fuera de operación no admite nuevos usos (lo valida el control de uso).
 */
export async function cambiarEstadoOperativo(_: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const u = await exigirAdmin();
  const v = estadoOperativoSchema.safeParse(Object.fromEntries(form));
  if (!v.success) return { error: v.error.issues[0]?.message ?? "Datos no válidos." };
  const { estacionId, estado, motivo } = v.data;
  const r = await conContexto({ usuarioId: u.id }, async (tx): Promise<EstadoFormulario> => {
    const e = await tx.estacion.findUnique({ where: { id: estacionId }, select: { estado: true, codigo: true, _count: { select: { sesionesUso: { where: { finEn: null } } } } } });
    if (!e) return { error: "El equipo no existe." };
    if (e.estado === estado) return { error: "El equipo ya tiene ese estado." };
    if (estado !== "OPERATIVA" && e._count.sesionesUso > 0) {
      return { error: "La computadora está en uso: primero cierra la sesión de uso desde el mapa." };
    }
    await tx.estacion.update({ where: { id: estacionId }, data: { estado } });
    await auditar(tx, { usuarioId: u.id, accion: "ESTADO_OPERATIVO_CAMBIADO", entidad: "estacion", entidadId: estacionId, detalles: { antes: e.estado, despues: estado, motivo } });
    return { ok: true, mensaje: estado === "OPERATIVA" ? `${e.codigo} volvió a estar operativa.` : `Estado de ${e.codigo} actualizado.` };
  });
  if (r.ok) {
    revalidatePath("/inventario", "layout");
    revalidatePath("/laboratorio");
    revalidatePath("/");
  }
  return r;
}

const ETIQUETA_CAMPO = { fabricante: "fabricante", modelo: "modelo", numeroSerie: "número de serie" } as const;

/**
 * Administrador: asigna a la ficha del equipo el fabricante, el modelo y el número de serie
 * detectados por una captura de hardware de ESE equipo. No sobrescribe un número de serie
 * distinto (la captura podría ser de otra computadora). Queda auditado con los valores previos.
 */
export async function aplicarCaptura(_: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const u = await exigirAdmin();
  const v = z.object({ estacionId: z.string().uuid(), capturaId: z.string().uuid() }).safeParse(Object.fromEntries(form));
  if (!v.success) return { error: "Solicitud no válida." };
  const { estacionId, capturaId } = v.data;
  const r = await conContexto({ usuarioId: u.id }, async (tx): Promise<EstadoFormulario> => {
    const captura = await tx.capturaHardware.findFirst({ where: { id: capturaId, estacionId }, select: { datos: true } });
    const equipo = await tx.estacion.findUnique({ where: { id: estacionId }, select: { codigo: true, fabricante: true, modelo: true, numeroSerie: true } });
    if (!captura || !equipo) return { error: "La captura no pertenece a este equipo." };
    const datos = capturaSchema.safeParse(captura.datos);
    if (!datos.success) return { error: "La captura no tiene un formato válido." };
    const { cambios, conflictoSerie } = cambiosDesdeCaptura(equipo, datos.data);
    if (conflictoSerie) {
      return { error: "El número de serie detectado no coincide con el registrado: la captura podría ser de otra computadora. Verifíquelo y, si corresponde, corríjalo desde «Editar»." };
    }
    if (cambios.length === 0) return { ok: true, mensaje: "La ficha ya coincide con la captura: no hay datos nuevos que asignar." };
    await tx.estacion.update({ where: { id: estacionId }, data: Object.fromEntries(cambios.map((c) => [c.campo, c.nuevo])) });
    await auditar(tx, {
      usuarioId: u.id,
      accion: "CAPTURA_APLICADA",
      entidad: "estacion",
      entidadId: estacionId,
      detalles: { capturaId, cambios: Object.fromEntries(cambios.map((c) => [c.campo, { antes: c.actual, despues: c.nuevo }])) },
    });
    return { ok: true, mensaje: `Datos asignados a ${equipo.codigo}: ${cambios.map((c) => ETIQUETA_CAMPO[c.campo]).join(", ")}.` };
  });
  if (r.ok) {
    revalidatePath("/inventario", "layout");
    revalidatePath("/laboratorio");
  }
  return r;
}
