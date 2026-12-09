import Link from "next/link";
import type { Metadata } from "next";
import { z } from "zod";
import { requerirPersonal } from "@/lib/auth/sesion";
import { opcionesEstaciones } from "@/lib/consultas";
import { listarIncidencias } from "@/lib/consultas/incidencias";
import { ESTADO_INCIDENCIA } from "@/lib/incidencias";
import { fechaHora } from "@/lib/formato";
import { Encabezado, Insignia, Vacio } from "@/components/ui";
import type { EstadoIncidencia } from "@/generated/prisma/enums";

export const metadata: Metadata = { title: "Incidencias" };

const FILTROS_ESTADO = ["ACTIVAS", "TODAS", "ABIERTA", "EN_PROCESO", "RESUELTA"] as const;
type FiltroEstado = (typeof FILTROS_ESTADO)[number];

const ETIQUETA_FILTRO: Record<FiltroEstado, string> = { ACTIVAS: "Sin resolver", TODAS: "Todas", ...ESTADO_INCIDENCIA };

const TONO = { ABIERTA: "aviso", EN_PROCESO: "dorado", RESUELTA: "auto" } as const satisfies Record<EstadoIncidencia, "aviso" | "dorado" | "auto">;

const unico = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function PaginaIncidencias({ searchParams }: PageProps<"/incidencias">) {
  const u = await requerirPersonal();
  const sp = await searchParams;

  const estado: FiltroEstado = FILTROS_ESTADO.find((x) => x === unico(sp.estado)) ?? "ACTIVAS";
  const estacionId = z.string().uuid().safeParse(unico(sp.estacionId)).success ? unico(sp.estacionId) : "";
  const desde = unico(sp.desde).slice(0, 10);
  const hasta = unico(sp.hasta).slice(0, 10);
  const pedida = Number(unico(sp.pagina));
  const pagina = Number.isInteger(pedida) && pedida > 0 ? pedida : 1;

  const [{ incidencias, total, totalPaginas }, estaciones] = await Promise.all([
    listarIncidencias(u, { estado, estacionId: estacionId || undefined, desde, hasta, pagina, limite: 20 }),
    opcionesEstaciones(u),
  ]);

  function hrefPagina(numero: number) {
    const params = new URLSearchParams();
    if (estado !== "ACTIVAS") params.set("estado", estado);
    if (estacionId) params.set("estacionId", estacionId);
    if (desde) params.set("desde", desde);
    if (hasta) params.set("hasta", hasta);
    params.set("pagina", String(numero));
    return `/incidencias?${params.toString()}`;
  }

  return (
    <div className="aparecer">
      <Encabezado titulo="Incidencias" descripcion="Fallas reportadas en las estaciones, desde el reporte hasta la resolución." />

      <form className="tarjeta mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" role="search">
        <label className="grid gap-1 text-xs text-sutil">
          Estado
          <select name="estado" defaultValue={estado} className="campo">
            {FILTROS_ESTADO.map((v) => (
              <option key={v} value={v}>
                {ETIQUETA_FILTRO[v]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-sutil">
          Estación
          <select name="estacionId" defaultValue={estacionId} className="campo">
            <option value="">Todas las estaciones</option>
            {estaciones.map((e) => (
              <option key={e.id} value={e.id}>
                {e.codigo} · {e.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-sutil">
          Reportada desde
          <input type="date" name="desde" defaultValue={desde} className="campo" />
        </label>
        <label className="grid gap-1 text-xs text-sutil">
          Reportada hasta
          <input type="date" name="hasta" defaultValue={hasta} className="campo" />
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <button className="boton-secundario">Aplicar filtros</button>
          <Link href="/incidencias" className="boton-fantasma px-3 py-2 text-sm">
            Limpiar filtros
          </Link>
        </div>
      </form>

      {incidencias.length === 0 ? (
        <Vacio titulo="No hay incidencias con esos filtros" texto="Prueba con otro estado o amplía el rango de fechas." />
      ) : (
        <ul className="tarjeta divide-y divide-borde overflow-hidden">
          {incidencias.map((i) => (
            <li key={i.id}>
              <Link href={`/incidencias/${i.id}`} className="block px-4 py-3 hover:bg-niebla/60">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold">{i.estacion.codigo}</span>
                  <Insignia tono={TONO[i.estado]}>{ESTADO_INCIDENCIA[i.estado]}</Insignia>
                  {!i.asignadaA && i.estado !== "RESUELTA" && <Insignia>Sin asignar</Insignia>}
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-tinta">{i.descripcion}</p>
                <p className="mt-1 text-xs text-sutil">
                  {fechaHora(i.creadaEn)} · Reportó {i.reportadaPor}
                  {i.asignadaA ? ` · Atiende ${i.asignadaA}` : ""}
                  {i.resueltaEn ? ` · Resuelta ${fechaHora(i.resueltaEn)}` : ""}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-sutil">
        <p>
          {total} incidencia(s) encontrada(s).
          {totalPaginas > 0 && ` Página ${pagina} de ${totalPaginas}.`}
        </p>
        {totalPaginas > 1 && (
          <nav className="flex items-center gap-2" aria-label="Paginación">
            {pagina > 1 ? (
              <Link href={hrefPagina(pagina - 1)} className="boton-secundario">
                Anterior
              </Link>
            ) : (
              <span className="boton-secundario opacity-50">Anterior</span>
            )}
            {pagina < totalPaginas ? (
              <Link href={hrefPagina(pagina + 1)} className="boton-secundario">
                Siguiente
              </Link>
            ) : (
              <span className="boton-secundario opacity-50">Siguiente</span>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}
