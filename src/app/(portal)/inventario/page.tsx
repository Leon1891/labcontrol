import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight, Cpu, Package, Plus, Search } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { listarEstaciones } from "@/lib/consultas";
import { estadoVisual } from "@/lib/estado";
import { capacidad, relativo } from "@/lib/formato";
import { ChipEstado, Encabezado, Insignia, Vacio } from "@/components/ui";
import type { EstadoEstacion } from "@/generated/prisma/enums";

export const metadata: Metadata = { title: "Inventario" };

const FILTROS: { valor: EstadoEstacion | "TODOS"; etiqueta: string }[] = [
  { valor: "TODOS", etiqueta: "Todas" },
  { valor: "OPERATIVA", etiqueta: "Operativas" },
  { valor: "FALLA", etiqueta: "Con falla" },
  { valor: "MANTENIMIENTO", etiqueta: "Mantenimiento" },
  { valor: "BAJA", etiqueta: "De baja" },
];

export default async function PaginaInventario({ searchParams }: PageProps<"/inventario">) {
  const u = await requerirPersonal();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const estado = FILTROS.find((f) => f.valor === sp.estado)?.valor ?? "TODOS";
  const estaciones = await listarEstaciones(u, { q, estado });
  const esAdmin = u.rol === "ADMINISTRADOR";

  return (
    <div className="aparecer">
      <Encabezado
        titulo="Inventario"
        descripcion="Equipos, componentes y fichas técnicas."
        acciones={
          <>
            <Link href="/inventario/componentes" className="boton-secundario"><Package className="size-4" aria-hidden /> Componentes</Link>
            {esAdmin && <Link href="/inventario/nueva" className="boton-primario"><Plus className="size-4" aria-hidden /> Registrar equipo</Link>}
          </>
        }
      />

      <form className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-sutil" aria-hidden />
          <input name="q" defaultValue={q} className="campo pl-10" placeholder="Buscar por código, código patrimonial o componente" aria-label="Buscar por código" />
          {estado !== "TODOS" && <input type="hidden" name="estado" value={estado} />}
        </div>
        <button className="boton-secundario">Buscar</button>
      </form>
      <nav aria-label="Filtrar por estado" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {FILTROS.map((f) => {
          const activo = f.valor === estado;
          const params = new URLSearchParams({ ...(q ? { q } : {}), ...(f.valor !== "TODOS" ? { estado: f.valor } : {}) });
          return (
            <Link key={f.valor} href={`/inventario${params.size ? `?${params}` : ""}`} aria-current={activo ? "true" : undefined}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${activo ? "border-institucional bg-institucional text-white" : "border-borde bg-white text-tenue hover:text-tinta"}`}>
              {f.etiqueta}
            </Link>
          );
        })}
      </nav>

      {estaciones.length === 0 ? (
        <Vacio titulo="No se encontraron equipos" texto={q ? `Sin resultados para “${q}”.` : "Registra el primer equipo del laboratorio."} />
      ) : (
        <ul className="grid gap-2.5">
          {estaciones.map((e) => {
            const ev = estadoVisual(e.estado, e.sesionesUso.length > 0, e._count.incidencias);
            const cap = e.capturas[0];
            return (
              <li key={e.id}>
                <Link href={`/inventario/${encodeURIComponent(e.codigo)}`} className="tarjeta group flex items-center gap-4 p-4 transition hover:shadow-[var(--shadow-elevada)]">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-institucional-50 text-institucional">
                    <Cpu className="size-5" aria-hidden strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tracking-tight">{e.codigo}</span>
                      <ChipEstado estado={ev} pequeno />
                      {e.esExterna && <Insignia tono="aviso">Equipo externo de pruebas</Insignia>}
                      {e.esSintetica && <Insignia>Demostración</Insignia>}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-tenue">
                      {e.codigoPatrimonial ? `Patrimonial ${e.codigoPatrimonial}` : "Sin código patrimonial"} · {e._count.asignaciones} componentes
                      {cap ? ` · ${cap.procesador ?? "CPU no disponible"} · ${capacidad(cap.ramTotalBytes)} RAM` : ""}
                    </p>
                  </div>
                  <div className="hidden text-right text-xs text-sutil sm:block">{cap ? `Captura ${relativo(cap.capturadaEn)}` : "Sin captura"}</div>
                  <ChevronRight className="size-4 text-sutil transition group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 text-xs text-sutil">{estaciones.length} equipo(s). Los registros marcados como “Demostración” son datos sintéticos; el inventario real se importará tras su rectificación.</p>
    </div>
  );
}
