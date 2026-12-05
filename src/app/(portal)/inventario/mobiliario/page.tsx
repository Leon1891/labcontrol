import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Armchair, Search } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { listarMobiliario } from "@/lib/consultas";
import { cambiarEstadoMobiliario } from "@/app/acciones/mobiliario";
import { Encabezado, Insignia, Vacio } from "@/components/ui";
import { FormularioMobiliario } from "./formulario";

export const metadata: Metadata = { title: "Mobiliario" };

const TIPO = { SILLA: "Silla", MESA: "Mesa", OTRO: "Otro" } as const;
const ESTADO = { BUENO: "Buen estado", DANADO: "Dañado", RETIRADO: "Retirado" } as const;

export default async function PaginaMobiliario({ searchParams }: PageProps<"/inventario/mobiliario">) {
  const u = await requerirPersonal();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const muebles = await listarMobiliario(u, q);
  const esAdmin = u.rol === "ADMINISTRADOR";
  const cuenta = (e: keyof typeof ESTADO) => muebles.filter((m) => m.estado === e).length;

  return (
    <div className="aparecer">
      <Link href="/inventario" className="boton-fantasma -ml-2 mb-2 px-2 py-1 text-xs"><ArrowLeft className="size-3.5" aria-hidden /> Inventario</Link>
      <Encabezado titulo="Mobiliario" descripcion="Sillas y otros muebles del laboratorio, separados de los equipos de cómputo." />

      <p className="mb-4 text-sm text-tenue">
        {muebles.length} registro(s) · {cuenta("BUENO")} en buen estado · {cuenta("DANADO")} dañado(s) · {cuenta("RETIRADO")} retirado(s)
      </p>

      {esAdmin && (
        <section className="tarjeta mb-5 p-5" aria-label="Registrar mueble">
          <h2 className="mb-3 text-[15px] font-semibold">Registrar mueble</h2>
          <FormularioMobiliario />
        </section>
      )}

      <form className="mb-4 flex gap-3" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-sutil" aria-hidden />
          <input name="q" defaultValue={q} className="campo pl-10" placeholder="Buscar por código o nota" aria-label="Buscar mueble" />
        </div>
        <button className="boton-secundario">Buscar</button>
      </form>

      {muebles.length === 0 ? (
        <Vacio titulo="Sin mobiliario registrado" texto={q ? `Sin resultados para “${q}”.` : "Importa el inventario o registra un mueble."} />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {muebles.map((m) => (
            <li key={m.id} className="tarjeta flex items-center gap-3 p-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-institucional-50 text-institucional"><Armchair className="size-5" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {TIPO[m.tipo]}{m.numeroOriginal ? ` ${m.numeroOriginal}` : ""} {m.esSintetico && <Insignia>Demo</Insignia>}
                </p>
                <p className="truncate font-mono text-xs text-tenue">{m.codigoPatrimonial ?? "Sin código"}</p>
                {m.notas && <p className="truncate text-xs text-sutil">{m.notas}</p>}
              </div>
              {esAdmin ? (
                <form action={cambiarEstadoMobiliario} className="flex shrink-0 items-center gap-1">
                  <input type="hidden" name="id" value={m.id} />
                  <select name="estado" defaultValue={m.estado} className="campo !w-auto !py-1.5 text-xs" aria-label={`Estado de ${TIPO[m.tipo]} ${m.codigoPatrimonial ?? ""}`}>
                    {Object.entries(ESTADO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                  <button className="boton-secundario !px-2 !py-1.5 text-xs">Guardar</button>
                </form>
              ) : (
                <Insignia tono={m.estado === "BUENO" ? "auto" : "aviso"}>{ESTADO[m.estado]}</Insignia>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
