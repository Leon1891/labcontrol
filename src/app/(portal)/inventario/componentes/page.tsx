import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Search } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { listarComponentes, opcionesEstaciones } from "@/lib/consultas";
import { TIPO_COMPONENTE } from "@/lib/estado";
import { CodigoComponente, Encabezado, EstadoRegistro, Insignia, Vacio } from "@/components/ui";
import type {
  EstadoComponente,
  TipoComponente,
} from "@/generated/prisma/enums";
import { FormularioComponente } from "./formulario";
import { EditarComponente } from "./editar-componente";

export const metadata: Metadata = { title: "Componentes" };

const ESTADO_COMP: Record<EstadoComponente, string> = {
  OPERATIVO: "Operativo",
  DANADO: "Dañado",
  RETIRADO: "Retirado",
};

const ESTADOS: EstadoComponente[] = [
  "OPERATIVO",
  "DANADO",
  "RETIRADO",
];

export default async function PaginaComponentes({
  searchParams,
}: PageProps<"/inventario/componentes">) {
  // Solo el personal consulta el inventario detallado (ACC-01, matriz §4).
  const u = await requerirPersonal();
  const sp = await searchParams;

  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";

  const tipo = (
    typeof sp.tipo === "string" &&
    Object.prototype.hasOwnProperty.call(TIPO_COMPONENTE, sp.tipo)
      ? sp.tipo
      : "TODOS"
  ) as TipoComponente | "TODOS";

  const estado = (
    typeof sp.estado === "string" && ESTADOS.includes(sp.estado as EstadoComponente)
      ? sp.estado
      : "TODOS"
  ) as EstadoComponente | "TODOS";

  // Solo un UUID válido: otro valor haría fallar la consulta en PostgreSQL (error 500).
  const estacionId =
    typeof sp.estacionId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sp.estacionId)
      ? sp.estacionId
      : "";

  const sinAsignar = sp.sinAsignar === "1";

  const paginaSolicitada = Number(sp.pagina);
  const pagina =
    Number.isInteger(paginaSolicitada) && paginaSolicitada > 0
      ? paginaSolicitada
      : 1;

  const esAdmin = u.rol === "ADMINISTRADOR";

  const [resultado, estaciones] = await Promise.all([
    listarComponentes(u, {
      q,
      tipo,
      estado,
      estacionId: estacionId || undefined,
      sinAsignar: sinAsignar && !estacionId,
      pagina,
      limite: 20,
    }),
    esAdmin ? opcionesEstaciones(u) : Promise.resolve([]),
  ]);

  const { componentes, total, totalPaginas } = resultado;

  function hrefPagina(numero: number) {
    const params = new URLSearchParams();

    if (q) params.set("q", q);
    if (tipo !== "TODOS") params.set("tipo", tipo);
    if (estado !== "TODOS") params.set("estado", estado);
    if (estacionId) params.set("estacionId", estacionId);
    if (sinAsignar) params.set("sinAsignar", "1");
    params.set("pagina", String(numero));

    return `/inventario/componentes?${params.toString()}`;
  }

  return (
    <div className="aparecer">
      <Link
        href="/inventario"
        className="boton-fantasma -ml-2 mb-2 px-2 py-1 text-xs"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Inventario
      </Link>

      <Encabezado
        titulo="Componentes"
        descripcion="Monitores, periféricos, cables y accesorios."
      />

      {esAdmin && (
        <details
          className="tarjeta mb-5 p-5 [&_summary::-webkit-details-marker]:hidden"
          open={false}
        >
          <summary className="cursor-pointer list-none text-[15px] font-semibold">
            + Registrar componente
          </summary>
          <div className="mt-4">
            <FormularioComponente estaciones={estaciones} />
          </div>
        </details>
      )}

      <form className="tarjeta mb-4 flex flex-col gap-3 p-4" role="search">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-sutil"
            aria-hidden
          />
          <input
            name="q"
            defaultValue={q}
            className="campo pl-10"
            placeholder="Buscar por código, serie, marca o modelo"
            aria-label="Buscar componente"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <select
            name="tipo"
            defaultValue={tipo}
            className="campo"
            aria-label="Filtrar por tipo"
          >
            <option value="TODOS">Todos los tipos</option>
            {Object.entries(TIPO_COMPONENTE).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>

          <select
            name="estado"
            defaultValue={estado}
            className="campo"
            aria-label="Filtrar por estado"
          >
            <option value="TODOS">Todos los estados</option>
            {ESTADOS.map((v) => (
              <option key={v} value={v}>
                {ESTADO_COMP[v]}
              </option>
            ))}
          </select>

          {esAdmin && (
            <select
              name="estacionId"
              defaultValue={estacionId}
              className="campo"
              aria-label="Filtrar por estación"
            >
              <option value="">Todas las estaciones</option>
              {estaciones.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.codigo} · {e.nombre}
                </option>
              ))}
            </select>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm text-tenue">
          <input
            type="checkbox"
            name="sinAsignar"
            value="1"
            defaultChecked={sinAsignar}
            className="size-4 accent-current"
          />
          Mostrar solamente componentes sin asignar
        </label>

        <div className="flex flex-wrap gap-2">
          <button className="boton-secundario">Aplicar filtros</button>
          <Link
            href="/inventario/componentes"
            className="boton-fantasma px-3 py-2 text-sm"
          >
            Limpiar filtros
          </Link>
        </div>
      </form>

      {componentes.length === 0 ? (
        <Vacio titulo="No hay componentes" />
      ) : (
        <div className="tarjeta overflow-hidden">
          <table className="w-full text-sm">
            <thead className="hidden bg-niebla/60 text-left text-xs text-tenue sm:table-header-group">
              <tr>
                <th className="px-4 py-2.5 font-medium">Tipo</th>
                <th className="px-4 py-2.5 font-medium">
                  Código patrimonial
                </th>
                <th className="px-4 py-2.5 font-medium">Marca / modelo</th>
                <th className="px-4 py-2.5 font-medium">Estación</th>
                <th className="px-4 py-2.5 font-medium">Estado</th>
                {esAdmin && (
                  <th className="px-4 py-2.5 font-medium">Acciones</th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-borde">
              {componentes.map((c) => (
                <tr
                  key={c.id}
                  className="grid grid-cols-2 gap-x-3 px-4 py-3 sm:table-row sm:p-0"
                >
                  <td className="font-medium sm:px-4 sm:py-2.5">
                    {TIPO_COMPONENTE[c.tipo]}{" "}
                    {c.esSintetico && <Insignia>Demo</Insignia>}{" "}
                    <EstadoRegistro pendiente={c.pendiente} porVerificar={c.porVerificar} />
                  </td>

                  <td className="text-right font-mono text-xs sm:px-4 sm:py-2.5 sm:text-left">
                    <CodigoComponente {...c} />
                  </td>

                  <td className="text-xs text-tenue sm:px-4 sm:py-2.5">
                    {[c.marca, c.modelo].filter(Boolean).join(" ") || "—"}
                  </td>

                  <td className="text-right text-xs sm:px-4 sm:py-2.5 sm:text-left">
                    {c.asignaciones[0] ? (
                      <Link
                        className="font-medium hover:underline"
                        href={`/inventario/${c.asignaciones[0].estacion.codigo}`}
                      >
                        {c.asignaciones[0].estacion.codigo}
                      </Link>
                    ) : (
                      <span className="text-sutil">Sin asignar</span>
                    )}
                  </td>

                  <td className="text-xs text-tenue sm:px-4 sm:py-2.5">
                    {ESTADO_COMP[c.estado]}
                  </td>

                  {esAdmin && (
                    <td className="col-span-2 sm:px-4 sm:py-2.5">
                      <EditarComponente componente={c} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-sutil">
        <p>
          {total} componente(s) encontrado(s).
          {totalPaginas > 0 && ` Página ${pagina} de ${totalPaginas}.`}
        </p>

        {totalPaginas > 1 && (
          <nav className="flex items-center gap-2" aria-label="Paginación">
            {pagina > 1 ? (
              <Link
                href={hrefPagina(pagina - 1)}
                className="boton-secundario"
              >
                Anterior
              </Link>
            ) : (
              <span className="boton-secundario opacity-50">Anterior</span>
            )}

            {pagina < totalPaginas ? (
              <Link
                href={hrefPagina(pagina + 1)}
                className="boton-secundario"
              >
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