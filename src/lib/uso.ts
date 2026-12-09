import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { UsuarioActual } from "./auth/sesion";
import { conContexto, type Tx } from "./db";
import { fechaHonduras, leerRango, rangoHonduras } from "./rango";

/**
 * Consultas de utilización (ACC-08 historial y ACC-09 reportes).
 * El personal lee todo (RLS, matriz §4); los nombres se obtienen con lc.nombres_usuarios.
 */
export const ROLES = ["ADMINISTRADOR", "INGENIERO", "ESTUDIANTE"] as const;
export type RolFiltro = (typeof ROLES)[number];
export const POR_PAGINA = 25;

export type FiltroUso = { desde: string; hasta: string; estacion: string; persona: string; rol: RolFiltro | ""; pagina: number };
type Parametros = Record<string, string | string[] | undefined>;

const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Lee los filtros de la URL (con valores seguros por defecto: últimos 7 días). */
export function leerFiltroUso(sp: Parametros): FiltroUso {
  const { desde, hasta } = leerRango(sp.desde, sp.hasta, fechaHonduras(new Date()));
  const rol = uno(sp.rol);
  const pagina = Number.parseInt(uno(sp.pagina), 10);
  return {
    desde,
    hasta,
    estacion: uno(sp.estacion).slice(0, 30),
    persona: /^[0-9a-f-]{36}$/i.test(uno(sp.persona)) ? uno(sp.persona) : "",
    rol: (ROLES as readonly string[]).includes(rol) ? (rol as RolFiltro) : "",
    pagina: Number.isFinite(pagina) && pagina > 0 ? Math.min(pagina, 10_000) : 1,
  };
}

export type Persona = { id: string; nombre: string; rol: string };

async function personas(tx: Tx, ids: string[]): Promise<Map<string, Persona>> {
  if (ids.length === 0) return new Map();
  const filas = await tx.$queryRaw<Persona[]>`SELECT "id", "nombre", "rol" FROM lc.nombres_usuarios(${ids}::uuid[])`;
  return new Map(filas.map((p) => [p.id, p]));
}

export type FilaUso = {
  id: string;
  estacion: string;
  persona: string;
  rol: string | null;
  inicioEn: Date;
  finEn: Date | null;
  cerradaPor: string | null;
  motivoCierre: string | null;
  /** Posición del mapa que ocupaba la computadora al iniciar el uso. */
  posicion: string | null;
  /** Docente responsable presente al iniciar (usos de estudiantes). */
  responsable: string | null;
  observaciones: string | null;
};

/**
 * Usos que COMENZARON en el rango de días (hora de Honduras), con filtros de estación,
 * persona y rol. `pagina: null` devuelve todo (exportación, máx. 10 000 filas).
 */
export async function consultarUsos(u: UsuarioActual, f: FiltroUso, pagina: number | null = f.pagina) {
  const { inicio, fin } = rangoHonduras(f.desde, f.hasta);
  return conContexto({ usuarioId: u.id }, async (tx) => {
    const base: Prisma.SesionUsoWhereInput = {
      inicioEn: { gte: inicio, lt: fin },
      ...(f.estacion ? { estacion: { codigo: f.estacion } } : {}),
    };
    // Personas presentes en el rango (para el filtro y para resolver el rol).
    const presentes = await tx.sesionUso.findMany({ where: base, distinct: ["usuarioId"], select: { usuarioId: true } });
    const mapa = await personas(tx, presentes.map((p) => p.usuarioId));
    let ids: string[] | null = null;
    if (f.rol) ids = [...mapa.values()].filter((p) => p.rol === f.rol).map((p) => p.id);
    if (f.persona) ids = (ids ?? [f.persona]).filter((id) => id === f.persona);
    const where: Prisma.SesionUsoWhereInput = ids ? { ...base, usuarioId: { in: ids } } : base;

    const [total, filas] = await Promise.all([
      tx.sesionUso.count({ where }),
      tx.sesionUso.findMany({
        where,
        orderBy: { inicioEn: "desc" },
        skip: pagina === null ? 0 : (pagina - 1) * POR_PAGINA,
        take: pagina === null ? 10_000 : POR_PAGINA,
        select: {
          id: true,
          usuarioId: true,
          inicioEn: true,
          finEn: true,
          cerradaPor: true,
          motivoCierre: true,
          observaciones: true,
          responsableId: true,
          posicion: { select: { codigo: true } },
          estacion: { select: { codigo: true } },
        },
      }),
    ]);
    // Nombres de los docentes responsables (aparte: no se agregan al filtro de personas).
    const responsables = await personas(tx, [...new Set(filas.map((x) => x.responsableId).filter((id): id is string => Boolean(id)))]);
    return {
      total,
      paginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
      personas: [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
      filas: filas.map<FilaUso>((x) => ({
        id: x.id,
        estacion: x.estacion.codigo,
        persona: mapa.get(x.usuarioId)?.nombre ?? "Otro usuario",
        rol: mapa.get(x.usuarioId)?.rol ?? null,
        inicioEn: x.inicioEn,
        finEn: x.finEn,
        cerradaPor: x.cerradaPor,
        motivoCierre: x.motivoCierre,
        posicion: x.posicion?.codigo ?? null,
        responsable: x.responsableId ? (responsables.get(x.responsableId)?.nombre ?? "Otro usuario") : null,
        observaciones: x.observaciones,
      })),
    };
  });
}

/** Historial propio del estudiante (RLS: solo ve sus usos). */
export async function misUsos(u: UsuarioActual, limite = 5) {
  return conContexto({ usuarioId: u.id }, (tx) =>
    tx.sesionUso.findMany({
      where: { usuarioId: u.id },
      orderBy: { inicioEn: "desc" },
      take: limite,
      select: { id: true, inicioEn: true, finEn: true, estacion: { select: { codigo: true } } },
    }),
  );
}

/**
 * ACC-09: usos que se TRASLAPAN con el rango (los abiertos cuentan hasta ahora), más la lista
 * de estaciones del laboratorio, para el reporte de ocupación.
 */
export async function usosParaReporte(u: UsuarioActual, desde: string, hasta: string) {
  const { inicio, fin } = rangoHonduras(desde, hasta);
  return conContexto({ usuarioId: u.id }, async (tx) => {
    const [usos, estaciones] = await Promise.all([
      tx.sesionUso.findMany({
        where: { inicioEn: { lt: fin }, OR: [{ finEn: null }, { finEn: { gt: inicio } }] },
        select: { usuarioId: true, inicioEn: true, finEn: true, estacion: { select: { codigo: true } } },
      }),
      tx.estacion.findMany({ where: { esExterna: false, laboratorioId: { not: null } }, orderBy: { codigo: "asc" }, select: { codigo: true } }),
    ]);
    const mapa = await personas(tx, [...new Set<string>(usos.map((x) => x.usuarioId))]);
    const ahora = new Date();
    return {
      rango: { inicio, fin },
      estaciones: estaciones.map((e) => e.codigo),
      personas: mapa.size,
      registros: usos.map((x) => ({ estacion: x.estacion.codigo, rol: mapa.get(x.usuarioId)?.rol ?? null, inicio: x.inicioEn, fin: x.finEn ?? ahora })),
    };
  });
}