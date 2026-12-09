import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, CheckCircle2, ClipboardList, Cpu, Search } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { inventarioPendiente, type FiltroPendientes } from "@/lib/consultas/inventario-pendiente";
import { TIPO_COMPONENTE } from "@/lib/estado";
import { fechaHora } from "@/lib/formato";
import { CodigoComponente, Encabezado, EstadoRegistro, Insignia, Vacio } from "@/components/ui";
import type { TipoComponente } from "@/generated/prisma/enums";
import { EditarComponente } from "../componentes/editar-componente";

export const metadata: Metadata = { title: "Inventario pendiente" };

const TIPOS = [
  { valor: "todos", etiqueta: "Todo lo pendiente" },
  { valor: "registrar", etiqueta: "Pendiente de registrar" },
  { valor: "verificar", etiqueta: "Pendiente de verificación" },
] as const;

const CATEGORIAS = [
  { valor: "TODAS", etiqueta: "Todas las áreas" },
  { valor: "LABORATORIO", etiqueta: "Laboratorio" },
  { valor: "PRACTICAS", etiqueta: "Prácticas" },
] as const;

export default async function PaginaPendientes({ searchParams }: PageProps<"/inventario/pendientes">) {
  const u = await requerirPersonal();
  const sp = await searchParams;
  const tipo = TIPOS.find((t) => t.valor === sp.tipo)?.valor ?? "todos";
  const categoria = CATEGORIAS.find((c) => c.valor === sp.categoria)?.valor ?? "TODAS";
  const componente = (Object.keys(TIPO_COMPONENTE) as TipoComponente[]).find((t) => t === sp.componente) ?? "TODOS";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 40) : "";
  const filtro: FiltroPendientes = { tipo, categoria, componente, q };
  const { resumen: r, revision } = await inventarioPendiente(u, filtro);
  const esAdmin = u.rol === "ADMINISTRADOR";

  const url = (cambios: Record<string, string | null>) => {
    const actual: Record<string, string | null> = {
      tipo: tipo !== "todos" ? tipo : null,
      categoria: categoria !== "TODAS" ? categoria : null,
      componente: componente !== "TODOS" ? componente : null,
      q: q || null,
      ...cambios,
    };
    const p = new URLSearchParams(Object.entries(actual).filter((e): e is [string, string] => Boolean(e[1])));
    return `/inventario/pendientes${p.size ? `?${p}` : ""}`;
  };
  const chip = (activo: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${activo ? "border-institucional bg-institucional text-white" : "border-borde bg-white text-tenue hover:text-tinta"}`;
  const totalFiltrado = revision.reduce((n, e) => n + e.componentes.length, 0);

  const indicadores = [
    { etiqueta: "Equipos en el inventario", valor: r.equipos, nota: "Laboratorio y prácticas" },
    { etiqueta: "Equipos con inventario completo", valor: r.equiposCompletos, nota: "Todos sus códigos confirmados" },
    { etiqueta: "Equipos con información pendiente", valor: r.equiposConPendientes, nota: r.equiposSinCodigo ? `${r.equiposSinCodigo} sin código de equipo` : "Requieren revisión", tono: r.equiposConPendientes ? "aviso" : undefined },
    { etiqueta: "Componentes sin registrar", valor: r.sinRegistrar, nota: `de ${r.componentes} componentes`, tono: r.sinRegistrar ? "aviso" : undefined },
    { etiqueta: "Pendientes de verificación", valor: r.porVerificar, nota: "Código por confirmar", tono: r.porVerificar ? "dorado" : undefined },
  ] as const;

  return (
    <div className="aparecer">
      <Link href="/inventario" className="boton-fantasma -ml-2 mb-2 px-2 py-1 text-xs"><ArrowLeft className="size-3.5" aria-hidden /> Inventario</Link>
      <Encabezado
        titulo="Inventario pendiente"
        descripcion="Estado del registro de códigos. Es independiente del estado operativo: una computadora puede usarse aunque tenga códigos pendientes."
      />

      <section aria-label="Avance del inventario" className="tarjeta mb-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-tenue">Avance real del inventario físico</p>
            <p className="mt-1 text-[34px] font-semibold leading-none tracking-tight">{r.avance.toLocaleString("es-HN", { maximumFractionDigits: 1 })} %</p>
            <p className="mt-1 text-xs text-sutil">{r.confirmados} de {r.componentes} componentes con código registrado y sin verificación pendiente.</p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-tenue">
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-institucional" /> Confirmados {r.confirmados}</span>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-dorado" /> Por verificar {r.porVerificar}</span>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-falla" /> Sin registrar {r.sinRegistrar}</span>
          </div>
        </div>
        {r.componentes > 0 && (
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-niebla" role="img" aria-label={`Confirmados ${r.confirmados}, por verificar ${r.porVerificar}, sin registrar ${r.sinRegistrar}`}>
            <div className="bg-institucional" style={{ width: `${(r.confirmados / r.componentes) * 100}%` }} />
            <div className="bg-dorado" style={{ width: `${(r.porVerificar / r.componentes) * 100}%` }} />
            <div className="bg-falla" style={{ width: `${(r.sinRegistrar / r.componentes) * 100}%` }} />
          </div>
        )}
      </section>

      <section aria-label="Indicadores" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {indicadores.map((t) => (
          <div key={t.etiqueta} className="tarjeta p-4">
            <p className="text-xs text-tenue">{t.etiqueta}</p>
            <p className={`mt-2 text-[26px] font-semibold leading-none tracking-tight ${"tono" in t && t.tono === "aviso" ? "text-falla-tinta" : "tono" in t && t.tono === "dorado" ? "text-[#7a6114]" : ""}`}>{t.valor}</p>
            <p className="mt-1 text-[11px] text-sutil">{t.nota}</p>
          </div>
        ))}
      </section>

      {r.porTipo.length > 0 && (
        <section aria-label="Por tipo de componente" className="tarjeta mb-6 overflow-x-auto p-0">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="bg-niebla/60 text-left text-xs text-tenue">
              <tr>
                <th className="px-4 py-2.5 font-medium">Tipo de componente</th>
                <th className="px-4 py-2.5 text-right font-medium">Total</th>
                <th className="px-4 py-2.5 text-right font-medium">Sin registrar</th>
                <th className="px-4 py-2.5 text-right font-medium">Por verificar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {r.porTipo.map((t) => (
                <tr key={t.tipo}>
                  <td className="px-4 py-2"><Link className="hover:underline" href={url({ componente: t.tipo })}>{TIPO_COMPONENTE[t.tipo]}</Link></td>
                  <td className="px-4 py-2 text-right tabular-nums">{t.total}</td>
                  <td className={`px-4 py-2 text-right tabular-nums ${t.sinRegistrar ? "font-medium text-falla-tinta" : "text-sutil"}`}>{t.sinRegistrar}</td>
                  <td className={`px-4 py-2 text-right tabular-nums ${t.porVerificar ? "font-medium text-[#7a6114]" : "text-sutil"}`}>{t.porVerificar}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold"><ClipboardList className="size-4" aria-hidden /> Equipos que requieren revisión</h2>
      <form className="mb-3 flex flex-col gap-3 sm:flex-row" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-sutil" aria-hidden />
          <input name="q" defaultValue={q} className="campo pl-10" placeholder="N° de caja o código del equipo (ej. 33, CAJA-33, PR-04)" aria-label="Buscar equipo" />
          {tipo !== "todos" && <input type="hidden" name="tipo" value={tipo} />}
          {categoria !== "TODAS" && <input type="hidden" name="categoria" value={categoria} />}
          {componente !== "TODOS" && <input type="hidden" name="componente" value={componente} />}
        </div>
        <button className="boton-secundario">Buscar</button>
      </form>
      <nav aria-label="Filtrar por tipo de pendiente" className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TIPOS.map((t) => (
          <Link key={t.valor} href={url({ tipo: t.valor !== "todos" ? t.valor : null })} aria-current={t.valor === tipo ? "true" : undefined} className={chip(t.valor === tipo)}>{t.etiqueta}</Link>
        ))}
      </nav>
      <nav aria-label="Filtrar por área y componente" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {CATEGORIAS.map((c) => (
          <Link key={c.valor} href={url({ categoria: c.valor !== "TODAS" ? c.valor : null })} aria-current={c.valor === categoria ? "true" : undefined} className={chip(c.valor === categoria)}>{c.etiqueta}</Link>
        ))}
        {componente !== "TODOS" && (
          <Link href={url({ componente: null })} className={chip(true)}>{TIPO_COMPONENTE[componente]} ✕</Link>
        )}
      </nav>

      {revision.length === 0 ? (
        r.componentes === 0 ? (
          <Vacio titulo="No hay información disponible" texto="Todavía no se ha importado el inventario del laboratorio." />
        ) : (
          <div className="rounded-[var(--radius-suave)] border border-dashed border-borde px-6 py-10 text-center">
            <CheckCircle2 className="mx-auto mb-2 size-6 text-disponible-tinta" aria-hidden />
            <p className="font-medium">No hay pendientes con estos filtros</p>
            <p className="mt-1 text-sm text-tenue">Todos los componentes seleccionados tienen su código registrado y confirmado.</p>
          </div>
        )
      ) : (
        <ul className="grid gap-3">
          {revision.map((e) => (
            <li key={e.id} className="tarjeta p-4" id={e.codigo}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Cpu className="size-4 text-institucional" aria-hidden />
                <Link href={`/inventario/${encodeURIComponent(e.codigo)}`} className="font-semibold tracking-tight hover:underline">
                  {e.numeroCaja ? `Caja ${e.numeroCaja}` : e.codigo}
                </Link>
                <span className="text-xs text-sutil">{e.codigo}</span>
                {e.categoria === "PRACTICAS" && <Insignia tono="dorado">Prácticas</Insignia>}
                <span className="text-xs text-tenue">· Equipo {e.codigoPatrimonial ?? <em className="text-falla-tinta">código pendiente de registrar</em>} · {e.posicion ?? "Sin ubicación en el mapa"} · {e.totalComponentes} componentes</span>
              </div>
              <ul className="divide-y divide-borde">
                {e.componentes.map((c) => (
                  <li key={c.id} className="py-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{c.descripcion ?? TIPO_COMPONENTE[c.tipo]}</span>
                      <EstadoRegistro pendiente={c.pendiente} porVerificar={c.porVerificar} />
                      <span className="text-xs text-tenue"><CodigoComponente {...c} /></span>
                    </div>
                    {(c.pendiente ? c.notaPendiente : c.notaVerificacion) && (
                      <p className="mt-0.5 text-xs text-tenue">{c.pendiente ? c.notaPendiente : c.notaVerificacion}</p>
                    )}
                    {c.actualizadoPor && <p className="text-[11px] text-sutil">Última modificación: {c.actualizadoPor} · {fechaHora(c.actualizadoEn)}</p>}
                    {esAdmin && <EditarComponente componente={c} etiqueta={c.pendiente ? "Registrar código" : "Verificar o corregir"} />}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-sutil">
        {revision.length} equipo(s) y {totalFiltrado} componente(s) con estos filtros. Los indicadores se calculan en cada consulta a partir de la base de datos.
        {!esAdmin && " Solo el administrador puede completar o corregir códigos."}
      </p>
    </div>
  );
}
