import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { TipoComponente } from "@/generated/prisma/enums";
import type { UsuarioActual } from "../auth/sesion";
import { conContexto, type Tx } from "../db";

/**
 * Estado del INVENTARIO (registro y verificación de códigos), independiente del estado
 * operativo y de la ocupación: una computadora puede usarse aunque tenga códigos pendientes.
 *
 *  - Pendiente de registrar: el componente no tiene código individual (ni patrimonial ni serie).
 *  - Pendiente de verificación: tiene código, pero falta confirmarlo físicamente.
 *  - Confirmado: tiene código y no está marcado para verificación.
 *
 * Todo se calcula en cada consulta a partir de la base de datos: no hay valores guardados ni estimados.
 */

const ctx = (u: UsuarioActual) => ({ usuarioId: u.id });

export type FiltroPendientes = {
  /** registrar | verificar | todos (equipos que requieren revisión) */
  tipo?: "registrar" | "verificar" | "todos";
  categoria?: "LABORATORIO" | "PRACTICAS" | "TODAS";
  componente?: TipoComponente | "TODOS";
  q?: string;
};

export type ComponentePendiente = {
  id: string;
  tipo: TipoComponente;
  descripcion: string | null;
  codigoPatrimonial: string | null;
  numeroSerie: string | null;
  numeroParte: string | null;
  marca: string | null;
  modelo: string | null;
  estado: "OPERATIVO" | "DANADO" | "RETIRADO";
  pendiente: boolean;
  notaPendiente: string | null;
  porVerificar: boolean;
  notaVerificacion: string | null;
  actualizadoEn: Date;
  actualizadoPor: string | null;
};

export type EquipoRevision = {
  id: string;
  codigo: string;
  numeroCaja: number | null;
  categoria: "LABORATORIO" | "PRACTICAS";
  codigoPatrimonial: string | null;
  posicion: string | null;
  totalComponentes: number;
  componentes: ComponentePendiente[];
};

export type ResumenInventario = {
  equipos: number;
  equiposCompletos: number;
  equiposConPendientes: number;
  equiposSinCodigo: number;
  componentes: number;
  sinRegistrar: number;
  porVerificar: number;
  confirmados: number;
  /** Porcentaje de componentes con código confirmado (0–100, un decimal). */
  avance: number;
  porTipo: { tipo: TipoComponente; total: number; sinRegistrar: number; porVerificar: number }[];
};

/** Equipos que forman parte del inventario del laboratorio (excluye externos y dados de baja). */
const EQUIPO_INVENTARIO: Prisma.EstacionWhereInput = { esExterna: false, estado: { not: "BAJA" } };

async function cargar(tx: Tx) {
  return tx.estacion.findMany({
    where: EQUIPO_INVENTARIO,
    orderBy: [{ categoria: "asc" }, { numeroCaja: { sort: "asc", nulls: "last" } }, { codigo: "asc" }],
    select: {
      id: true,
      codigo: true,
      numeroCaja: true,
      categoria: true,
      codigoPatrimonial: true,
      ubicaciones: { where: { hasta: null }, select: { posicion: { select: { codigo: true, area: { select: { nombre: true } } } } } },
      asignaciones: {
        where: { retiradoEn: null },
        orderBy: { componente: { tipo: "asc" } },
        select: {
          componente: {
            select: {
              id: true,
              tipo: true,
              descripcion: true,
              codigoPatrimonial: true,
              numeroSerie: true,
              numeroParte: true,
              marca: true,
              modelo: true,
              estado: true,
              pendiente: true,
              notaPendiente: true,
              porVerificar: true,
              notaVerificacion: true,
              actualizadoEn: true,
              actualizadoPor: { select: { nombre: true } },
            },
          },
        },
      },
    },
  });
}

export async function inventarioPendiente(u: UsuarioActual, f: FiltroPendientes = {}) {
  return conContexto(ctx(u), async (tx) => {
    const equipos = await cargar(tx);
    const todos = equipos.flatMap((e) => e.asignaciones.map((a) => a.componente));

    const porTipo = new Map<TipoComponente, { tipo: TipoComponente; total: number; sinRegistrar: number; porVerificar: number }>();
    for (const c of todos) {
      const t = porTipo.get(c.tipo) ?? { tipo: c.tipo, total: 0, sinRegistrar: 0, porVerificar: 0 };
      t.total++;
      if (c.pendiente) t.sinRegistrar++;
      if (c.porVerificar) t.porVerificar++;
      porTipo.set(c.tipo, t);
    }
    const sinRegistrar = todos.filter((c) => c.pendiente).length;
    const porVerificar = todos.filter((c) => c.porVerificar).length;
    const confirmados = todos.length - sinRegistrar - porVerificar;
    const conPendientes = equipos.filter((e) => !e.codigoPatrimonial || e.asignaciones.some((a) => a.componente.pendiente || a.componente.porVerificar));
    const resumen: ResumenInventario = {
      equipos: equipos.length,
      equiposCompletos: equipos.length - conPendientes.length,
      equiposConPendientes: conPendientes.length,
      equiposSinCodigo: equipos.filter((e) => !e.codigoPatrimonial).length,
      componentes: todos.length,
      sinRegistrar,
      porVerificar,
      confirmados,
      avance: todos.length ? Math.round((confirmados / todos.length) * 1000) / 10 : 0,
      porTipo: [...porTipo.values()],
    };

    // Listado filtrado de equipos que requieren revisión.
    const tipo = f.tipo ?? "todos";
    const q = f.q?.trim().toUpperCase();
    const coincide = (c: (typeof todos)[number]) =>
      (tipo === "todos" ? c.pendiente || c.porVerificar : tipo === "registrar" ? c.pendiente : c.porVerificar) &&
      (!f.componente || f.componente === "TODOS" || c.tipo === f.componente);
    const revision: EquipoRevision[] = [];
    for (const e of equipos) {
      if (f.categoria && f.categoria !== "TODAS" && e.categoria !== f.categoria) continue;
      if (q && !(e.codigo.includes(q) || String(e.numeroCaja ?? "") === q || (e.codigoPatrimonial ?? "").includes(q))) continue;
      const comps = e.asignaciones.map((a) => a.componente).filter(coincide);
      if (comps.length === 0) continue;
      const v = e.ubicaciones[0]?.posicion;
      revision.push({
        id: e.id,
        codigo: e.codigo,
        numeroCaja: e.numeroCaja,
        categoria: e.categoria,
        codigoPatrimonial: e.codigoPatrimonial,
        posicion: v ? `Posición ${v.codigo} · ${v.area.nombre}` : null,
        totalComponentes: e.asignaciones.length,
        componentes: comps.map(({ actualizadoPor, ...c }) => ({ ...c, actualizadoPor: actualizadoPor?.nombre ?? null })),
      });
    }
    return { resumen, revision };
  });
}

/** Solo los indicadores (para el inicio). */
export async function resumenInventario(u: UsuarioActual): Promise<ResumenInventario> {
  return (await inventarioPendiente(u)).resumen;
}
