"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { auditar } from "@/lib/auditoria";
import { conContexto, esErrorUnico } from "@/lib/db";
import { calcularMovimientos } from "@/lib/distribucion";

export type ResultadoDistribucion = { ok?: boolean; error?: string; mensaje?: string; version?: number; conflicto?: boolean };

const esquema = z.object({
  version: z.number().int().min(0),
  cambios: z
    .array(z.object({ estacionId: z.string().uuid(), posicionId: z.string().uuid().nullable() }))
    .min(1, "No hay cambios que guardar.")
    .max(200),
});

class ErrorDistribucion extends Error {
  constructor(
    mensaje: string,
    readonly conflicto = false,
  ) {
    super(mensaje);
  }
}

/** Traduce los errores de los triggers de PostgreSQL a mensajes para la persona. */
function mensajeBD(e: unknown): string | null {
  const texto = `${e instanceof Error ? e.message : ""} ${JSON.stringify((e as { meta?: unknown })?.meta ?? "")}`;
  if (texto.includes("EQUIPO_EN_USO")) return "Una de las computadoras tiene una sesión de uso abierta. Ciérrala antes de moverla.";
  if (texto.includes("ZONA_NO_PERMITIDA")) return "Ese equipo no puede ubicarse en esa zona (las estaciones y los equipos de prácticas tienen áreas separadas).";
  if (texto.includes("POSICION_INACTIVA")) return "La posición elegida no está disponible.";
  if (texto.includes("EQUIPO_NO_UBICABLE")) return "Los equipos externos o dados de baja no se ubican en el mapa.";
  return null;
}

/**
 * Guarda la nueva distribución del mapa en UNA transacción:
 *  1. Control de concurrencia optimista: la versión enviada debe ser la vigente; si otro
 *     administrador guardó antes, se rechaza y se pide recargar (nada se pierde en silencio).
 *  2. Se cierran las ubicaciones vigentes de los equipos que cambian y luego se crean las
 *     nuevas. Así los intercambios son atómicos y los índices únicos parciales impiden dos
 *     equipos en una posición o un equipo en dos posiciones.
 *  3. Cada movimiento queda en la auditoría (equipo, posición anterior y nueva, usuario, tipo).
 */
export async function guardarDistribucion(entrada: { version: number; cambios: { estacionId: string; posicionId: string | null }[] }): Promise<ResultadoDistribucion> {
  const u = await obtenerUsuario();
  if (!u || u.rol !== "ADMINISTRADOR") return { error: "Solo un administrador puede modificar la distribución del mapa." };
  const v = esquema.safeParse(entrada);
  if (!v.success) return { error: v.error.issues[0]?.message ?? "Datos no válidos." };
  const { version, cambios } = v.data;

  try {
    const r = await conContexto({ usuarioId: u.id }, async (tx) => {
      const lab = await tx.laboratorio.findFirst({ orderBy: { creadoEn: "asc" }, select: { id: true } });
      if (!lab) throw new ErrorDistribucion("No hay un laboratorio registrado.");
      // Bloquea la fila del laboratorio y avanza la versión solo si nadie guardó antes.
      const avance = await tx.laboratorio.updateMany({ where: { id: lab.id, versionDistribucion: version }, data: { versionDistribucion: { increment: 1 } } });
      if (avance.count !== 1) throw new ErrorDistribucion("Otra persona guardó cambios en la distribución mientras editabas. Recarga para ver la versión actual.", true);

      const equipos = await tx.estacion.findMany({
        where: { laboratorioId: lab.id, esExterna: false },
        select: { id: true, codigo: true, ubicaciones: { where: { hasta: null }, select: { id: true, posicionId: true } } },
      });
      const actual = new Map(equipos.map((e) => [e.id, e.ubicaciones[0]?.posicionId ?? null]));
      const calculo = calcularMovimientos(actual, cambios);
      if (!calculo.ok) throw new ErrorDistribucion(calculo.error);
      if (calculo.movimientos.length === 0) throw new ErrorDistribucion("No hay cambios que guardar.");

      const posiciones = await tx.posicion.findMany({ where: { area: { laboratorioId: lab.id } }, select: { id: true, codigo: true } });
      const codigoPos = new Map(posiciones.map((p) => [p.id, p.codigo]));
      for (const m of calculo.movimientos) if (m.hacia && !codigoPos.has(m.hacia)) throw new ErrorDistribucion("Una de las posiciones no existe.");
      const codigoEq = new Map(equipos.map((e) => [e.id, e.codigo]));

      // Serializa con quien intente iniciar un uso en estos equipos al mismo tiempo.
      for (const m of calculo.movimientos) await tx.$executeRaw`SELECT lc.bloquear_estacion(${m.estacionId}::uuid)`;
      const ahora = new Date();
      // 1) Cerrar las ubicaciones vigentes de los equipos que se mueven.
      await tx.ubicacionEstacion.updateMany({
        where: { estacionId: { in: calculo.movimientos.map((m) => m.estacionId) }, hasta: null },
        data: { hasta: ahora },
      });
      // 2) Crear las nuevas (los triggers validan zona, uso activo y posición activa).
      for (const m of calculo.movimientos) {
        if (m.hacia) {
          await tx.ubicacionEstacion.create({ data: { estacionId: m.estacionId, posicionId: m.hacia, movimiento: m.tipo, usuarioId: u.id, desde: ahora } });
        } else {
          // RETIRO: el equipo sale del mapa; si no tenía uso abierto se valida igual.
          const enUso = await tx.sesionUso.count({ where: { estacionId: m.estacionId, finEn: null } });
          if (enUso > 0) throw new ErrorDistribucion(`La computadora ${codigoEq.get(m.estacionId)} tiene una sesión de uso abierta.`);
        }
        await auditar(tx, {
          usuarioId: u.id,
          accion: "EQUIPO_REUBICADO",
          entidad: "estacion",
          entidadId: m.estacionId,
          detalles: {
            equipo: codigoEq.get(m.estacionId) ?? null,
            tipo: m.tipo,
            posicionAnterior: m.desde ? (codigoPos.get(m.desde) ?? null) : null,
            posicionNueva: m.hacia ? (codigoPos.get(m.hacia) ?? null) : null,
            version: version + 1,
          },
        });
      }
      return { movimientos: calculo.movimientos.length, version: version + 1 };
    });
    revalidatePath("/laboratorio");
    revalidatePath("/inventario", "layout");
    revalidatePath("/");
    return { ok: true, version: r.version, mensaje: `Distribución guardada (${r.movimientos} movimiento${r.movimientos === 1 ? "" : "s"}).` };
  } catch (e) {
    if (e instanceof ErrorDistribucion) return { error: e.message, conflicto: e.conflicto };
    const bd = mensajeBD(e);
    if (bd) return { error: bd };
    if (esErrorUnico(e)) return { error: "Otra persona ocupó una de esas posiciones al mismo tiempo. Recarga e inténtalo de nuevo.", conflicto: true };
    console.error("[distribucion] error al guardar", e);
    return { error: "No se pudo guardar la distribución." };
  }
}
