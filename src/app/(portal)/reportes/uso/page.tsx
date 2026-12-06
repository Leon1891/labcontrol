import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { fechaHonduras, leerRango } from "@/lib/rango";
import { agregarUso, diasEntre, horas, type Fila } from "@/lib/reportes-uso";
import { usosParaReporte } from "@/lib/uso";
import { Encabezado } from "@/components/ui";

export const metadata: Metadata = { title: "Reportes de uso" };

const ETIQUETA_ROL: Record<string, string> = { ADMINISTRADOR: "Administración", INGENIERO: "Docentes", ESTUDIANTE: "Estudiantes", SIN_ROL: "Sin dato" };

/** Barra horizontal: una sola serie, color institucional, valor como texto (no solo color). */
function Barras({ filas, etiqueta, vacio }: { filas: Fila[]; etiqueta?: (clave: string) => string; vacio: string }) {
  const maximo = Math.max(1, ...filas.map((f) => f.minutos));
  if (filas.every((f) => f.minutos === 0)) return <p className="text-sm text-sutil">{vacio}</p>;
  return (
    <ul className="grid gap-1.5">
      {filas.map((f) => (
        <li key={f.clave} className="grid grid-cols-[72px_1fr_64px] items-center gap-2 text-xs" title={`${f.usos} usos`}>
          <span className="truncate text-tenue">{etiqueta ? etiqueta(f.clave) : f.clave}</span>
          <span className="h-3 rounded-r bg-niebla" aria-hidden>
            <span className="block h-3 rounded-r bg-institucional" style={{ width: `${(f.minutos / maximo) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums">{horas(f.minutos)} h</span>
        </li>
      ))}
    </ul>
  );
}

function Tarjeta({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <div className="tarjeta p-4">
      <p className="text-xs text-tenue">{titulo}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-institucional">{valor}</p>
      {detalle && <p className="text-[11px] text-sutil">{detalle}</p>}
    </div>
  );
}

/** ACC-09: reportes de utilización del laboratorio (solo personal: matriz §4). */
export default async function ReportesUso({ searchParams }: PageProps<"/reportes/uso">) {
  const u = await requerirPersonal();
  const sp = await searchParams;
  const { desde, hasta } = leerRango(sp.desde, sp.hasta, fechaHonduras(new Date()), 30);
  const datos = await usosParaReporte(u, desde, hasta);
  const r = agregarUso(datos.registros, datos.rango, datos.estaciones, diasEntre(desde, hasta));
  const usadas = r.porEstacion.filter((f) => f.minutos > 0);
  const consulta = new URLSearchParams({ desde, hasta }).toString();

  return (
    <div className="aparecer">
      <Encabezado titulo="Reportes de uso" descripcion={`Ocupación del laboratorio del ${desde} al ${hasta} (hora de Honduras).`} />

      <form method="get" className="tarjeta mb-5 flex flex-wrap items-end gap-3 p-4" aria-label="Rango del reporte">
        <div>
          <label htmlFor="desde" className="etiqueta">Desde</label>
          <input id="desde" name="desde" type="date" defaultValue={desde} className="campo" />
        </div>
        <div>
          <label htmlFor="hasta" className="etiqueta">Hasta</label>
          <input id="hasta" name="hasta" type="date" defaultValue={hasta} className="campo" />
        </div>
        <button className="boton-primario">Actualizar</button>
        <span className="ml-auto flex flex-wrap gap-2">
          {(["estacion", "dia", "franja", "rol"] as const).map((t) => (
            <a key={t} href={`/reportes/uso/exportar?${consulta}&tipo=${t}`} className="boton-secundario px-3 py-1.5 text-xs">
              <Download className="size-3.5" aria-hidden /> CSV por {t === "estacion" ? "estación" : t === "dia" ? "día" : t === "franja" ? "franja" : "rol"}
            </a>
          ))}
        </span>
      </form>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tarjeta titulo="Horas de uso" valor={horas(r.totalMinutos)} />
        <Tarjeta titulo="Usos registrados" valor={String(r.totalUsos)} />
        <Tarjeta titulo="Personas distintas" valor={String(datos.personas)} />
        <Tarjeta titulo="Promedio por uso" valor={r.totalUsos ? `${Math.round(r.totalMinutos / r.totalUsos)} min` : "—"} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="tarjeta p-5" aria-labelledby="r-estacion">
          <h2 id="r-estacion" className="mb-3 text-[15px] font-semibold">Horas por estación</h2>
          <Barras filas={r.porEstacion} vacio="Sin usos en el rango." />
          {usadas.length > 0 && (
            <p className="mt-3 text-xs text-tenue">
              Más usada: <b className="font-medium text-tinta">{usadas[0].clave}</b> · Menos usada: <b className="font-medium text-tinta">{r.porEstacion[r.porEstacion.length - 1].clave}</b>
            </p>
          )}
        </section>
        <section className="tarjeta p-5" aria-labelledby="r-franja">
          <h2 id="r-franja" className="mb-3 text-[15px] font-semibold">Ocupación por franja horaria</h2>
          <Barras filas={r.porFranja.filter((f) => Number(f.clave) >= 6 && Number(f.clave) <= 21)} etiqueta={(h) => `${h}:00`} vacio="Sin usos en el rango." />
        </section>
        <section className="tarjeta p-5" aria-labelledby="r-dia">
          <h2 id="r-dia" className="mb-3 text-[15px] font-semibold">Horas por día</h2>
          <Barras filas={r.porDia} etiqueta={(d) => d.slice(5)} vacio="Sin usos en el rango." />
        </section>
        <section className="tarjeta p-5" aria-labelledby="r-rol">
          <h2 id="r-rol" className="mb-3 text-[15px] font-semibold">Horas por rol</h2>
          <Barras filas={r.porRol} etiqueta={(k) => ETIQUETA_ROL[k] ?? k} vacio="Sin usos en el rango." />
        </section>
      </div>
      <p className="mt-4 text-xs text-sutil">
        Los usos que siguen abiertos cuentan hasta este momento. Detalle por persona en el <Link href={`/historial?ver=uso&${consulta}`} className="text-institucional hover:underline">historial</Link>.
      </p>
    </div>
  );
}