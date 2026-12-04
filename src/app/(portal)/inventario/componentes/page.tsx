import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Search } from "lucide-react";
import { requerirUsuario } from "@/lib/auth/sesion";
import { listarComponentes, opcionesEstaciones } from "@/lib/consultas";
import { TIPO_COMPONENTE } from "@/lib/estado";
import { Encabezado, Insignia, Vacio } from "@/components/ui";
import type { TipoComponente } from "@/generated/prisma/enums";
import { FormularioComponente } from "./formulario";
import { EditarComponente } from "./editar-componente";

export const metadata: Metadata = { title: "Componentes" };

const ESTADO_COMP = {
  OPERATIVO: "Operativo",
  DANADO: "Dañado",
  RETIRADO: "Retirado",
} as const;

export default async function PaginaComponentes({
  searchParams,
}: PageProps<"/inventario/componentes">) {
  const u = await requerirUsuario();
  const sp = await searchParams;

  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";

  const tipo = (
    typeof sp.tipo === "string" &&
    Object.prototype.hasOwnProperty.call(TIPO_COMPONENTE, sp.tipo)
      ? sp.tipo
      : "TODOS"
  ) as TipoComponente | "TODOS";

  const esAdmin = u.rol === "ADMINISTRADOR";

  const [componentes, estaciones] = await Promise.all([
    listarComponentes(u, q, tipo),
    esAdmin ? opcionesEstaciones(u) : Promise.resolve([]),
  ]);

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
          open={componentes.length === 0}
        >
          <summary className="cursor-pointer list-none text-[15px] font-semibold">
            + Registrar componente
          </summary>
          <div className="mt-4">
            <FormularioComponente estaciones={estaciones} />
          </div>
        </details>
      )}

      <form className="mb-4 flex flex-col gap-2 sm:flex-row" role="search">
        <div className="relative flex-1">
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

        <select
          name="tipo"
          defaultValue={tipo}
          className="campo sm:w-52"
          aria-label="Tipo"
        >
          <option value="TODOS">Todos los tipos</option>
          {Object.entries(TIPO_COMPONENTE).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>

        <button className="boton-secundario">Filtrar</button>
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
                    {c.esSintetico && <Insignia>Demo</Insignia>}
                  </td>

                  <td className="text-right font-mono text-xs sm:px-4 sm:py-2.5 sm:text-left">
                    {c.codigoPatrimonial ?? "—"}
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

      <p className="mt-3 text-xs text-sutil">
        {componentes.length} componente(s)
        {componentes.length === 300
          ? " (máximo mostrado; refine la búsqueda)"
          : ""}
        .
      </p>
    </div>
  );
}
