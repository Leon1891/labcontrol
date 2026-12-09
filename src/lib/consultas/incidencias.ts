import "server-only";
import type { EstadoIncidencia } from "@/generated/prisma/enums";
import type { UsuarioActual } from "../auth/sesion";
import { conContexto, type Tx } from "../db";
import { limitesDia } from "../incidencias";

const ctx = (u: UsuarioActual) => ({ usuarioId: u.id });

/** Nombres de las personas (solo el personal los obtiene; ver lc.nombres_usuarios en consultas.ts). */
async function nombres(tx: Tx, ids: (string | null | undefined)[]) {
  const unicos = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (unicos.length === 0) return new Map<string, string>();
  const filas = await tx.$queryRaw<{ id: string; nombre: string }[]>`SELECT "id", "nombre" FROM lc.nombres_usuarios(${unicos}::uuid[])`;
  return new Map(filas.map((f) => [f.id, f.nombre]));
}

export type FiltroIncidencias = {
  /** ACTIVAS = ABIERTA + EN_PROCESO. */
  estado?: EstadoIncidencia | "ACTIVAS" | "TODAS";
  estacionId?: string;
  /** AAAA-MM-DD, día local de Honduras. */
  desde?: string;
  hasta?: string;
  pagina?: number;
  limite?: number;
};

export async function listarIncidencias(u: UsuarioActual, f: FiltroIncidencias = {}) {
  const estado = f.estado ?? "ACTIVAS";
  const pagina = Math.max(1, Math.floor(f.pagina ?? 1));
  const limite = Math.min(100, Math.max(1, Math.floor(f.limite ?? 20)));
  const rango = limitesDia(f.desde, f.hasta);

  const where = {
    ...(estado === "ACTIVAS" ? { estado: { not: "RESUELTA" as const } } : estado !== "TODAS" ? { estado } : {}),
    ...(f.estacionId ? { estacionId: f.estacionId } : {}),
    ...(rango ? { creadaEn: rango } : {}),
  };

  return conContexto(ctx(u), async (tx) => {
    const [filas, total] = await Promise.all([
      tx.incidencia.findMany({
        where,
        orderBy: [{ creadaEn: "desc" }, { id: "asc" }],
        skip: (pagina - 1) * limite,
        take: limite,
        select: {
          id: true,
          descripcion: true,
          estado: true,
          creadaEn: true,
          resueltaEn: true,
          reportadaPorId: true,
          asignadaAId: true,
          estacion: { select: { codigo: true } },
        },
      }),
      tx.incidencia.count({ where }),
    ]);
    const mapa = await nombres(tx, filas.flatMap((i) => [i.reportadaPorId, i.asignadaAId]));
    const incidencias = filas.map((i) => ({
      ...i,
      reportadaPor: mapa.get(i.reportadaPorId) ?? "Otro usuario",
      asignadaA: i.asignadaAId ? (mapa.get(i.asignadaAId) ?? "Otro usuario") : null,
    }));
    return { incidencias, total, pagina, limite, totalPaginas: Math.ceil(total / limite) };
  });
}

/** Incidencia con su línea de tiempo y los mantenimientos asociados. Devuelve null si no existe. */
export async function detalleIncidencia(u: UsuarioActual, id: string) {
  return conContexto(ctx(u), async (tx) => {
    const i = await tx.incidencia.findUnique({
      where: { id },
      include: {
        estacion: { select: { codigo: true, nombre: true, estado: true } },
        eventos: { orderBy: [{ creadoEn: "asc" }, { id: "asc" }] },
        mantenimientos: { orderBy: { inicioEn: "asc" } },
      },
    });
    if (!i) return null;
    const mapa = await nombres(tx, [
      i.reportadaPorId,
      i.asignadaAId,
      ...i.eventos.map((e) => e.usuarioId),
      ...i.mantenimientos.map((m) => m.realizadoPorId),
    ]);
    return { ...i, nombres: Object.fromEntries(mapa) as Record<string, string> };
  });
}

/** Personas a quienes se puede asignar una incidencia. Solo el administrador puede listarlas (RLS). */
export async function personalAsignable(u: UsuarioActual) {
  if (u.rol !== "ADMINISTRADOR") return [];
  return conContexto(ctx(u), (tx) =>
    tx.usuario.findMany({
      where: { activo: true, rol: { in: ["ADMINISTRADOR", "INGENIERO"] } },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
  );
}