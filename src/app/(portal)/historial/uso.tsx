import Link from "next/link";
import { Download } from "lucide-react";
import type { UsuarioActual } from "@/lib/auth/sesion";
import { opcionesEstaciones } from "@/lib/consultas";
import { duracionEntre, fechaHora } from "@/lib/formato";
import { consultarUsos, ROLES, type FiltroUso } from "@/lib/uso";
import { Vacio } from "@/components/ui";

export const ETIQUETA_ROL: Record<string, string> = { ADMINISTRADOR: "Administración", INGENIERO: "Docente", ESTUDIANTE: "Estudiante" };
export const ETIQUETA_CIERRE: Record<string, string> = {
  USUARIO: "Liberada por la persona",
  SALIDA: "Al registrar la salida",
  ADMIN: "Cerrada por el personal",
  AUTOMATICO: "Cierre automático por tiempo",
};

/** Parámetros de la URL que conservan los filtros (para paginar y exportar). */
export function consultaFiltro(f: FiltroUso, extra: Record<string, string> = {}) {
  const p = new URLSearchParams({ ver: "uso", desde: f.desde, hasta: f.hasta });
  if (f.estacion) p.set("estacion", f.estacion);
  if (f.persona) p.set("persona", f.persona);
  if (f.rol) p.set("rol", f.rol);
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return p.toString();
}

/** ACC-08: historial de utilización con filtros, duración, paginación y exportación CSV. */
export async function HistorialUso({ u, f }: { u: UsuarioActual; f: FiltroUso }) {
  const [datos, estaciones] = await Promise.all([consultarUsos(u, f), opcionesEstaciones(u)]);
  return (
    <div>
      <form method="get" className="tarjeta mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end" aria-label="Filtros del historial">
        <input type="hidden" name="ver" value="uso" />
        <div>
          <label htmlFor="desde" className="etiqueta">Desde</label>
          <input id="desde" name="desde" type="date" defaultValue={f.desde} className="campo" />
        </div>
        <div>
          <label htmlFor="hasta" className="etiqueta">Hasta</label>
          <input id="hasta" name="hasta" type="date" defaultValue={f.hasta} className="campo" />
        </div>
        <div>
          <label htmlFor="estacion" className="etiqueta">Estación</label>
          <select id="estacion" name="estacion" defaultValue={f.estacion} className="campo">
            <option value="">Todas</option>
            {estaciones.map((e) => <option key={e.id} value={e.codigo}>{e.codigo}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="persona" className="etiqueta">Persona</label>
          <select id="persona" name="persona" defaultValue={f.persona} className="campo">
            <option value="">Todas</option>
            {datos.personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="rol" className="etiqueta">Rol</label>
          <select id="rol" name="rol" defaultValue={f.rol} className="campo">
            <option value="">Todos</option>
            {ROLES.map((r) => <option key={r} value={r}>{ETIQUETA_ROL[r]}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <button className="boton-primario flex-1">Filtrar</button>
          <a href={`/historial/exportar?${consultaFiltro(f)}`} className="boton-secundario" title="Exportar a CSV">
            <Download className="size-4" aria-hidden /> CSV
          </a>
        </div>
      </form>

      <p className="mb-2 text-xs text-tenue" role="status">
        {datos.total} {datos.total === 1 ? "uso" : "usos"} entre el {f.desde} y el {f.hasta} (hora de Honduras).
      </p>

      {datos.filas.length === 0 ? (
        <Vacio titulo="Sin usos en este rango" />
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-borde text-xs text-tenue">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Estación</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Persona</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Inicio</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Duración</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Cierre</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {datos.filas.map((x) => (
                <tr key={x.id}>
                  <td className="px-4 py-2.5 font-medium">{x.estacion}{x.posicion && <span className="block text-xs font-normal text-sutil">Posición {x.posicion}</span>}</td>
                  <td className="px-4 py-2.5">{x.persona}<span className="block text-xs text-tenue">{x.rol ? ETIQUETA_ROL[x.rol] : ""}</span></td>
                  <td className="px-4 py-2.5 text-xs">{fechaHora(x.inicioEn)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{x.finEn ? duracionEntre(x.inicioEn, x.finEn) : <span className="text-ocupada-tinta">En uso</span>}</td>
                  <td className="px-4 py-2.5 text-xs text-tenue">
                    {x.cerradaPor ? ETIQUETA_CIERRE[x.cerradaPor] : "—"}
                    {x.motivoCierre ? <span className="block">{x.motivoCierre}</span> : null}
                    {x.responsable ? <span className="block">Responsable: {x.responsable}</span> : null}
                    {x.observaciones ? <span className="block italic">«{x.observaciones}»</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {datos.paginas > 1 && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-center gap-3 text-sm">
          {f.pagina > 1 ? <Link className="boton-secundario px-3 py-1.5 text-xs" href={`/historial?${consultaFiltro(f, { pagina: String(f.pagina - 1) })}`}>Anterior</Link> : null}
          <span className="text-tenue">Página {f.pagina} de {datos.paginas}</span>
          {f.pagina < datos.paginas ? <Link className="boton-secundario px-3 py-1.5 text-xs" href={`/historial?${consultaFiltro(f, { pagina: String(f.pagina + 1) })}`}>Siguiente</Link> : null}
        </nav>
      )}
    </div>
  );
}