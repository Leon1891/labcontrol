import Link from "next/link";
import type { Metadata } from "next";
import { Armchair, ChevronRight, ClipboardList, Cpu, Download, Package, Plus, Search } from "lucide-react";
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

const CATEGORIAS = [
  { valor: "TODAS", etiqueta: "Todas las áreas" },
  { valor: "LABORATORIO", etiqueta: "Laboratorio" },
  { valor: "PRACTICAS", etiqueta: "Prácticas" },
] as const;

export default async function PaginaInventario({ searchParams }: PageProps<"/inventario">) {
  const u = await requerirPersonal();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const estado = FILTROS.find((f) => f.valor === sp.estado)?.valor ?? "TODOS";
  const categoria = CATEGORIAS.find((c) => c.valor === sp.categoria)?.valor ?? "TODAS";
  const pendientes = sp.pendientes === "1";
  const sinUbicacion = sp.sinUbicacion === "1";
  const filtro = { q, estado, categoria, pendientes, sinUbicacion };
  const estaciones = await listarEstaciones(u, filtro);
  /** URL con los filtros actuales y los cambios indicados. */
  const url = (cambios: Record<string, string | null>, base = "/inventario") => {
    const actual: Record<string, string | null> = {
      q: q || null,
      estado: estado !== "TODOS" ? estado : null,
      categoria: categoria !== "TODAS" ? categoria : null,
      pendientes: pendientes ? "1" : null,
      sinUbicacion: sinUbicacion ? "1" : null,
      ...cambios,
    };
    const p = new URLSearchParams(Object.entries(actual).filter((e): e is [string, string] => Boolean(e[1])));
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  const chip = (activo: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${activo ? "border-institucional bg-institucional text-white" : "border-borde bg-white text-tenue hover:text-tinta"}`;
  const esAdmin = u.rol === "ADMINISTRADOR";

  return (
    <div className="aparecer">
      <Encabezado
        titulo="Inventario"
        descripcion="Equipos, componentes y fichas técnicas."
        acciones={
          <>
            <Link href="/inventario/pendientes" className="boton-secundario"><ClipboardList className="size-4" aria-hidden /> Pendientes</Link>
            <Link href="/inventario/componentes" className="boton-secundario"><Package className="size-4" aria-hidden /> Componentes</Link>
            <Link href="/inventario/mobiliario" className="boton-secundario"><Armchair className="size-4" aria-hidden /> Mobiliario</Link>
            <a href={url({}, "/inventario/exportar")} className="boton-secundario"><Download className="size-4" aria-hidden /> Exportar CSV</a>
            {esAdmin && <Link href="/inventario/nueva" className="boton-primario"><Plus className="size-4" aria-hidden /> Registrar equipo</Link>}
          </>
        }
      />

      <form className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-sutil" aria-hidden />
          <input name="q" defaultValue={q} className="campo pl-10" placeholder="N° de caja, código de inventario, serie o número de parte" aria-label="Buscar por número de caja o código" />
          {estado !== "TODOS" && <input type="hidden" name="estado" value={estado} />}
          {categoria !== "TODAS" && <input type="hidden" name="categoria" value={categoria} />}
          {pendientes && <input type="hidden" name="pendientes" value="1" />}
          {sinUbicacion && <input type="hidden" name="sinUbicacion" value="1" />}
        </div>
        <button className="boton-secundario">Buscar</button>
      </form>
      <nav aria-label="Filtrar por estado" className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {FILTROS.map((f) => (
          <Link key={f.valor} href={url({ estado: f.valor !== "TODOS" ? f.valor : null })} aria-current={f.valor === estado ? "true" : undefined} className={chip(f.valor === estado)}>
            {f.etiqueta}
          </Link>
        ))}
      </nav>
      <nav aria-label="Filtrar por área y verificación" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {CATEGORIAS.map((c) => (
          <Link key={c.valor} href={url({ categoria: c.valor !== "TODAS" ? c.valor : null })} aria-current={c.valor === categoria ? "true" : undefined} className={chip(c.valor === categoria)}>
            {c.etiqueta}
          </Link>
        ))}
        <Link href={url({ pendientes: pendientes ? null : "1" })} aria-pressed={pendientes} className={chip(pendientes)}>Con información pendiente</Link>
        <Link href={url({ sinUbicacion: sinUbicacion ? null : "1" })} aria-pressed={sinUbicacion} className={chip(sinUbicacion)}>Sin ubicación en el mapa</Link>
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
                      <span className="font-semibold tracking-tight">{e.numeroCaja ? `Caja ${e.numeroCaja}` : e.codigo}</span>
                      {e.categoria === "PRACTICAS" && <Insignia tono="dorado">Prácticas</Insignia>}
                      <ChipEstado estado={ev} pequeno />
                      {e.esExterna && <Insignia tono="aviso">Equipo externo de pruebas</Insignia>}
                      {e.esSintetica && <Insignia>Demostración</Insignia>}
                      {e.asignaciones.length > 0 && <Insignia tono="aviso">{e.asignaciones.length} código(s) pendiente(s)</Insignia>}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-tenue">
                      {e.codigoPatrimonial ? `Inventario ${e.codigoPatrimonial}` : "Sin código de inventario"} · {e._count.asignaciones} componentes ·{" "}
                      {e.esExterna ? "Fuera del laboratorio" : e.ubicaciones[0] ? `Posición ${e.ubicaciones[0].posicion.codigo}` : "Sin ubicación"}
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
      <p className="mt-4 text-xs text-sutil">{estaciones.length} equipo(s). Los equipos «Caja N» y «PR-0N» provienen del inventario institucional importado. Los códigos pendientes no impiden usar una computadora.</p>
    </div>
  );
}
