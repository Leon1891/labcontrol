import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type {
  EstadoComponente,
  EstadoEstacion,
  TipoComponente,
} from "@/generated/prisma/enums";

import type { UsuarioActual } from "./auth/sesion";
import { conContexto, type Tx } from "./db";
import { estadoVisual, type EstadoVisual } from "./estado";
import { auditar } from "./auditoria";
import { env } from "./env";
import { zonaDe } from "./mapa";

/** Computadora tal como la muestra el mapa. La posición se toma de su ubicación vigente. */
export type EstacionMapa = {
  id: string;
  codigo: string;
  nombre: string;
  /** Rótulo corto del mapa: número de caja, "PR-01" o el número de la estación de demostración. */
  numero: string;
  numeroCaja: number | null;
  codigoPatrimonial: string | null;
  categoria: "LABORATORIO" | "PRACTICAS";
  esSintetica: boolean;
  posicionId: string | null;
  posicionCodigo: string | null;
  posX: number | null;
  posY: number | null;
  ubicacion: string | null;
  estado: EstadoVisual;
  usoPropioId: string | null;
  ocupadaPor: string | null;
  enUso: boolean;
  incidenciasAbiertas: number;
  componentesPendientes: number;
};

export type PosicionMapa = { id: string; codigo: string; area: string; categoria: "LABORATORIO" | "PRACTICAS"; x: number; y: number };

/** Rótulo corto para el mapa (no inventa números: usa el N° de caja si existe). */
export function rotuloEquipo(e: { codigo: string; numeroCaja: number | null }): string {
  if (e.numeroCaja) return String(e.numeroCaja);
  return e.codigo.replace(/^(EST|CAJA)-/, "");
}

const ctx = (u: UsuarioActual) => ({ usuarioId: u.id });

/**
 * Nombres de las personas para el PERSONAL (ADMINISTRADOR o INGENIERO), mediante la función
 * lc.nombres_usuarios (ACC-05): no abre la tabla usuarios. Para un estudiante devuelve un
 * mapa vacío y los demás se muestran como "Otro usuario".
 */


async function nombres(tx: Tx, ids: (string | null | undefined)[]) {
  const unicos = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (unicos.length === 0) return new Map<string, string>();
  const filas = await tx.$queryRaw<{ id: string; nombre: string }[]>`SELECT "id", "nombre" FROM lc.nombres_usuarios(${unicos}::uuid[])`;
  return new Map(filas.map((f) => [f.id, f.nombre]));
}

/* ---------- ACC-06: cierre perezoso de usos abandonados ---------- */

let cierreEnCurso: Promise<number> | null = null;
let ultimoCierre = 0;

/**
 * Cierra (como 'sistema') los usos abiertos hace más de USO_MAX_HORAS, con cerrada_por =
 * AUTOMATICO y queda auditado. Se ejecuta al consultar el mapa, como máximo una vez por minuto
 * por proceso (no requiere tareas programadas externas).
 */
export async function cerrarUsosAbandonados(): Promise<number> {
  if (cierreEnCurso) return cierreEnCurso;
  if (Date.now() - ultimoCierre < 60_000) return 0;
  ultimoCierre = Date.now();
  const horas = env().USO_MAX_HORAS;
  cierreEnCurso = conContexto({ sistema: true }, async (tx) => {
    const [{ n }] = await tx.$queryRaw<{ n: number }[]>`SELECT lc.cerrar_usos_abandonados(${horas}::int) AS n`;
    if (n > 0) {
      await auditar(tx, { accion: "USOS_CERRADOS_AUTOMATICAMENTE", entidad: "sesion_uso", detalles: { cantidad: n, horas } });
    }
    return n;
  })
    .catch((e) => {
      console.error("[uso] error al cerrar usos abandonados", e);
      return 0;
    })
    .finally(() => {
      cierreEnCurso = null;
    });
  return cierreEnCurso;
}

async function leerEquipos(tx: Tx, u: UsuarioActual): Promise<EstacionMapa[]> {
  const filas = await tx.estacion.findMany({
    where: { esExterna: false, laboratorioId: { not: null } },
    orderBy: [{ categoria: "asc" }, { numeroCaja: "asc" }, { codigo: "asc" }],
    include: {
      sesionesUso: { where: { finEn: null }, select: { id: true, usuarioId: true } },
      ubicaciones: { where: { hasta: null }, select: { posicion: { select: { id: true, codigo: true, posX: true, posY: true } } } },
      asignaciones: { where: { retiradoEn: null, componente: { OR: [{ pendiente: true }, { porVerificar: true }] } }, select: { id: true } },
      _count: { select: { incidencias: { where: { estado: { not: "RESUELTA" } } } } },
    },
  });
  const mapa = await nombres(tx, filas.map((f) => f.sesionesUso[0]?.usuarioId));
  return filas.map((e) => {
    const uso = e.sesionesUso[0];
    const pos = e.ubicaciones[0]?.posicion ?? null;
    return {
      id: e.id,
      codigo: e.codigo,
      nombre: e.nombre,
      numero: rotuloEquipo(e),
      numeroCaja: e.numeroCaja,
      codigoPatrimonial: e.codigoPatrimonial,
      categoria: e.categoria,
      esSintetica: e.esSintetica,
      posicionId: pos?.id ?? null,
      posicionCodigo: pos?.codigo ?? null,
      posX: pos?.posX ?? null,
      posY: pos?.posY ?? null,
      ubicacion: pos ? `Posición ${pos.codigo} · ${zonaDe(pos.posX, pos.posY)}` : null,
      estado: estadoVisual(e.estado, Boolean(uso), e._count.incidencias),
      usoPropioId: uso && uso.usuarioId === u.id ? uso.id : null,
      ocupadaPor: uso ? (mapa.get(uso.usuarioId) ?? null) : null,
      enUso: Boolean(uso),
      incidenciasAbiertas: e._count.incidencias,
      componentesPendientes: e.asignaciones.length,
    };
  });
}

/**
 * Computadoras y equipos de prácticas del laboratorio con su estado derivado y su posición
 * vigente (excluye equipos externos). Las que no tienen posición aparecen con posX = null.
 */
export async function estacionesLaboratorio(u: UsuarioActual): Promise<EstacionMapa[]> {
  await cerrarUsosAbandonados();
  return conContexto(ctx(u), (tx) => leerEquipos(tx, u));
}

/** Plano completo para el mapa y el editor: posiciones, equipos y versión de la distribución. */
export async function distribucionLaboratorio(u: UsuarioActual) {
  await cerrarUsosAbandonados();
  return conContexto(ctx(u), async (tx) => {
    const lab = await tx.laboratorio.findFirst({ orderBy: { creadoEn: "asc" }, select: { id: true, nombre: true, versionDistribucion: true } });
    const posiciones = lab
      ? await tx.posicion.findMany({
          where: { activa: true, area: { laboratorioId: lab.id } },
          orderBy: [{ area: { orden: "asc" } }, { orden: "asc" }],
          select: { id: true, codigo: true, posX: true, posY: true, area: { select: { codigo: true, categoria: true } } },
        })
      : [];
    const equipos = await leerEquipos(tx, u);
    return {
      laboratorio: lab?.nombre ?? "Laboratorio",
      version: lab?.versionDistribucion ?? 0,
      posiciones: posiciones.map<PosicionMapa>((p) => ({ id: p.id, codigo: p.codigo, area: p.area.codigo, categoria: p.area.categoria, x: p.posX, y: p.posY })),
      equipos,
    };
  });
}

export async function sesionLaboratorioAbierta(u: UsuarioActual) {
  return conContexto(ctx(u), (tx) =>
    tx.sesionLaboratorio.findFirst({ where: { usuarioId: u.id, salidaEn: null }, select: { id: true, entradaEn: true } }),
  );
}

export async function actividadReciente(u: UsuarioActual, limite = 8) {
  return conContexto(ctx(u), async (tx) => {
    const [usos, incidencias, capturas] = await Promise.all([
      tx.sesionUso.findMany({
        orderBy: { inicioEn: "desc" },
        take: limite,
        select: { id: true, inicioEn: true, finEn: true, usuarioId: true, estacion: { select: { codigo: true } } },
      }),
      tx.incidencia.findMany({
        orderBy: { creadaEn: "desc" },
        take: limite,
        select: { id: true, creadaEn: true, descripcion: true, estado: true, estacion: { select: { codigo: true } } },
      }),
      tx.capturaHardware.findMany({
        orderBy: { capturadaEn: "desc" },
        take: limite,
        select: { id: true, capturadaEn: true, origen: true, estacion: { select: { codigo: true } } },
      }),
    ]);
    const mapa = await nombres(tx, usos.map((x) => x.usuarioId));
    type Item = { id: string; fecha: Date; tipo: "uso" | "liberada" | "falla" | "captura"; texto: string; estacion: string };
    const items: Item[] = [
      ...usos.map((x) => {
        const quien = mapa.get(x.usuarioId);
        return {
          id: "u" + x.id,
          fecha: x.finEn ?? x.inicioEn,
          tipo: x.finEn ? ("liberada" as const) : ("uso" as const),
          texto: (x.finEn ? "Estación liberada" : "Estación en uso") + (quien ? ` · ${quien}` : ""),
          estacion: x.estacion.codigo,
        };
      }),
      ...incidencias.map((x) => ({ id: "i" + x.id, fecha: x.creadaEn, tipo: "falla" as const, texto: x.descripcion, estacion: x.estacion.codigo })),
      ...capturas.map((x) => ({
        id: "c" + x.id,
        fecha: x.capturadaEn,
        tipo: "captura" as const,
        texto: x.origen === "SCRIPT" ? "Captura automática de hardware" : "Captura de hardware importada",
        estacion: x.estacion.codigo,
      })),
    ];
    return items.sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, limite);
  });
}

export type FiltroInventario = {
  q?: string;
  estado?: EstadoEstacion | "TODOS";
  categoria?: "LABORATORIO" | "PRACTICAS" | "TODAS";
  /** Solo equipos con componentes pendientes de verificar o completar. */
  pendientes?: boolean;
  /** Solo equipos del laboratorio que no están ubicados en el mapa. */
  sinUbicacion?: boolean;
};

/** Condición de búsqueda y filtros del inventario (compartida por la pantalla y la exportación). */
function condicionInventario(f: FiltroInventario): Prisma.EstacionWhereInput {
  const q = f.q?.trim();
  const y: Prisma.EstacionWhereInput[] = [];
  if (f.estado && f.estado !== "TODOS") y.push({ estado: f.estado });
  if (f.categoria && f.categoria !== "TODAS") y.push({ categoria: f.categoria, esExterna: false });
  if (f.pendientes) y.push({ asignaciones: { some: { retiradoEn: null, componente: { OR: [{ pendiente: true }, { porVerificar: true }] } } } });
  if (f.sinUbicacion) y.push({ esExterna: false, estado: { not: "BAJA" }, ubicaciones: { none: { hasta: null } } });
  if (q) {
    const n = /^\d{1,4}$/.test(q) ? Number(q) : null;
    const comp = { contains: q, mode: "insensitive" as const };
    y.push({
      OR: [
        { codigo: comp },
        { codigoPatrimonial: comp },
        { nombre: comp },
        ...(n !== null ? [{ numeroCaja: n }] : []),
        { asignaciones: { some: { retiradoEn: null, componente: { OR: [{ codigoPatrimonial: comp }, { numeroSerie: comp }, { numeroParte: comp }] } } } },
      ],
    });
  }
  return y.length ? { AND: y } : {};
}

export async function listarEstaciones(u: UsuarioActual, f: FiltroInventario) {
  return conContexto(ctx(u), (tx) =>
    tx.estacion.findMany({
      where: condicionInventario(f),
      orderBy: [{ esExterna: "asc" }, { categoria: "asc" }, { numeroCaja: { sort: "asc", nulls: "last" } }, { codigo: "asc" }],
      include: {
        _count: {
          select: {
            asignaciones: { where: { retiradoEn: null } },
            incidencias: { where: { estado: { not: "RESUELTA" } } },
          },
        },
        asignaciones: { where: { retiradoEn: null, componente: { OR: [{ pendiente: true }, { porVerificar: true }] } }, select: { id: true } },
        ubicaciones: { where: { hasta: null }, select: { posicion: { select: { codigo: true } } } },
        capturas: { orderBy: { capturadaEn: "desc" }, take: 1, select: { capturadaEn: true, procesador: true, ramTotalBytes: true } },
        sesionesUso: { where: { finEn: null }, select: { id: true } },
      },
    }),
  );
}

/** Inventario completo para exportar: un renglón por componente vigente (o uno por equipo sin componentes). */
export async function inventarioParaExportar(u: UsuarioActual, f: FiltroInventario) {
  return conContexto(ctx(u), (tx) =>
    tx.estacion.findMany({
      where: condicionInventario(f),
      orderBy: [{ esExterna: "asc" }, { categoria: "asc" }, { numeroCaja: { sort: "asc", nulls: "last" } }, { codigo: "asc" }],
      select: {
        codigo: true,
        nombre: true,
        categoria: true,
        numeroCaja: true,
        codigoPatrimonial: true,
        estado: true,
        esExterna: true,
        esSintetica: true,
        notas: true,
        ubicaciones: { where: { hasta: null }, select: { posicion: { select: { codigo: true, area: { select: { nombre: true } } } } } },
        asignaciones: {
          where: { retiradoEn: null },
          orderBy: { componente: { tipo: "asc" } },
          select: { componente: { select: { tipo: true, descripcion: true, codigoPatrimonial: true, numeroSerie: true, numeroParte: true, estado: true, pendiente: true, notaPendiente: true, porVerificar: true, notaVerificacion: true } } },
        },
      },
    }),
  );
}

/** Mobiliario (sillas, mesas) del laboratorio. */
export async function listarMobiliario(u: UsuarioActual, q?: string) {
  const t = q?.trim();
  return conContexto(ctx(u), (tx) =>
    tx.mobiliario.findMany({
      where: t ? { OR: [{ codigoPatrimonial: { contains: t, mode: "insensitive" } }, { notas: { contains: t, mode: "insensitive" } }] } : {},
      orderBy: [{ tipo: "asc" }, { numeroOriginal: { sort: "asc", nulls: "last" } }, { codigoPatrimonial: "asc" }],
    }),
  );
}

export async function fichaEstacion(u: UsuarioActual, codigo: string) {
  return conContexto(ctx(u), async (tx) => {
    const e = await tx.estacion.findUnique({
      where: { codigo },
      include: {
        laboratorio: { select: { nombre: true } },
        asignaciones: { orderBy: { asignadoEn: "desc" }, include: { componente: true } },
        capturas: { orderBy: { capturadaEn: "desc" }, take: 10 },
        incidencias: {
          orderBy: { creadaEn: "desc" },
          take: 10,
          include: { componente: { select: { tipo: true, descripcion: true, codigoPatrimonial: true, numeroSerie: true } } },
        },
        mantenimientos: { orderBy: { inicioEn: "desc" }, take: 10 },
        sesionesUso: { where: { finEn: null }, select: { id: true } },
        ubicaciones: {
          orderBy: { desde: "desc" },
          take: 15,
          select: { id: true, desde: true, hasta: true, movimiento: true, usuarioId: true, motivo: true, posicion: { select: { codigo: true, area: { select: { nombre: true } } } } },
        },
      },
    });
    if (!e) return null;
    const vigente = e.ubicaciones.find((x) => x.hasta === null);
    const ubicacion = vigente ? `Posición ${vigente.posicion.codigo} · ${vigente.posicion.area.nombre}` : null;
    // La auditoría solo es visible para el administrador (RLS devuelve vacío al ingeniero).
    const cambios = await tx.auditoria.findMany({
      where: { entidad: "estacion", entidadId: e.id },
      orderBy: { creadoEn: "desc" },
      take: 15,
    });
    const mapa = await nombres(tx, [
      ...e.asignaciones.map((a) => a.usuarioId),
      ...e.incidencias.map((i) => i.reportadaPorId),
      ...e.mantenimientos.map((m) => m.realizadoPorId),
      ...cambios.map((c) => c.usuarioId),
      ...e.ubicaciones.map((x) => x.usuarioId),
    ]);
    return { ...e, ubicacion, cambios, nombres: Object.fromEntries(mapa) as Record<string, string> };
  });
}

export type FiltrosComponentes = {
  q?: string;
  tipo?: TipoComponente | "TODOS";
  estado?: EstadoComponente | "TODOS";
  estacionId?: string;
  sinAsignar?: boolean;
  pagina?: number;
  limite?: number;
};

export async function listarComponentes(
  u: UsuarioActual,
  f: FiltrosComponentes = {},
) {
  const q = f.q?.trim();
  const pagina = Math.max(1, Math.floor(f.pagina ?? 1));
  const limite = Math.min(100, Math.max(1, Math.floor(f.limite ?? 20)));

  const where = {
    ...(f.tipo && f.tipo !== "TODOS" ? { tipo: f.tipo } : {}),
    ...(f.estado && f.estado !== "TODOS"
      ? { estado: f.estado }
      : {}),
    ...(q
      ? {
          OR: [
            { codigoPatrimonial: { contains: q, mode: "insensitive" as const } },
            { numeroSerie: { contains: q, mode: "insensitive" as const } },
            { marca: { contains: q, mode: "insensitive" as const } },
            { modelo: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(f.estacionId
      ? {
          asignaciones: {
            some: {
              retiradoEn: null,
              estacionId: f.estacionId,
            },
          },
        }
      : f.sinAsignar
        ? {
            asignaciones: {
              none: { retiradoEn: null },
            },
          }
        : {}),
  };

  return conContexto(ctx(u), async (tx) => {
    const [componentes, total] = await Promise.all([
      tx.componente.findMany({
        where,
        orderBy: [
          { tipo: "asc" },
          { codigoPatrimonial: "asc" },
          { id: "asc" },
        ],
        skip: (pagina - 1) * limite,
        take: limite,
        include: {
          asignaciones: {
            where: { retiradoEn: null },
            select: {
              estacion: {
                select: { codigo: true },
              },
            },
          },
        },
      }),
      tx.componente.count({ where }),
    ]);

    return {
      componentes,
      total,
      pagina,
      limite,
      totalPaginas: Math.ceil(total / limite),
    };
  });
}

/**
 * Todos los componentes que se pueden asociar a una estación (los que no están ya en ella),
 * para el selector de la ficha técnica. Sin paginación: el selector debe ofrecerlos todos.
 */
export async function opcionesComponentes(u: UsuarioActual, estacionId: string) {
  return conContexto(ctx(u), (tx) =>
    tx.componente.findMany({
      where: { asignaciones: { none: { retiradoEn: null, estacionId } } },
      orderBy: [{ tipo: "asc" }, { codigoPatrimonial: "asc" }, { id: "asc" }],
      select: {
        id: true,
        tipo: true,
        codigoPatrimonial: true,
        asignaciones: { where: { retiradoEn: null }, select: { estacion: { select: { codigo: true } } } },
      },
    }),
  );
}

export async function opcionesEstaciones(u: UsuarioActual) {
  return conContexto(ctx(u), (tx) => tx.estacion.findMany({ orderBy: { codigo: "asc" }, select: { id: true, codigo: true, nombre: true } }));
}

/** Historial: el administrador ve todo; el ingeniero, sus registros (RLS) y eventos públicos. */
export async function historial(u: UsuarioActual) {
  return conContexto(ctx(u), async (tx) => {
    const [entradas, usos, fallas, mantenimientos, cambiosComponentes] = await Promise.all([
      tx.sesionLaboratorio.findMany({ orderBy: { entradaEn: "desc" }, take: 50 }),
      tx.sesionUso.findMany({ orderBy: { inicioEn: "desc" }, take: 50, include: { estacion: { select: { codigo: true } } } }),
      tx.incidencia.findMany({ orderBy: { creadaEn: "desc" }, take: 50, include: { estacion: { select: { codigo: true } } } }),
      tx.mantenimiento.findMany({ orderBy: { inicioEn: "desc" }, take: 50, include: { estacion: { select: { codigo: true } } } }),
      tx.asignacionComponente.findMany({
        orderBy: { asignadoEn: "desc" },
        take: 50,
        include: { estacion: { select: { codigo: true } }, componente: { select: { tipo: true, codigoPatrimonial: true } } },
      }),
    ]);
    const mapa = await nombres(tx, [
      ...entradas.map((x) => x.usuarioId),
      ...usos.map((x) => x.usuarioId),
      ...fallas.map((x) => x.reportadaPorId),
      ...mantenimientos.map((x) => x.realizadoPorId),
    ]);
    return { entradas, usos, fallas, mantenimientos, cambiosComponentes, nombres: Object.fromEntries(mapa) as Record<string, string> };
  });
}

export type UsoActivo = { id: string; estacion: string; nombre: string; rol: string | null; inicioEn: Date };

/** ACC-05: sesiones de uso abiertas para la supervisión del personal (más antiguas primero). */
export async function usosActivos(u: UsuarioActual): Promise<UsoActivo[]> {
  await cerrarUsosAbandonados();
  return conContexto(ctx(u), async (tx) => {
    const usos = await tx.sesionUso.findMany({
      where: { finEn: null },
      orderBy: { inicioEn: "asc" },
      select: { id: true, usuarioId: true, inicioEn: true, estacion: { select: { codigo: true } } },
    });
    const ids = [...new Set(usos.map((x) => x.usuarioId))];
    const personas = ids.length
      ? await tx.$queryRaw<{ id: string; nombre: string; rol: string }[]>`SELECT "id", "nombre", "rol" FROM lc.nombres_usuarios(${ids}::uuid[])`
      : [];
    const porId = new Map(personas.map((p) => [p.id, p]));
    return usos.map((x) => ({
      id: x.id,
      estacion: x.estacion.codigo,
      nombre: porId.get(x.usuarioId)?.nombre ?? "Otro usuario",
      rol: porId.get(x.usuarioId)?.rol ?? null,
      inicioEn: x.inicioEn,
    }));
  });
}