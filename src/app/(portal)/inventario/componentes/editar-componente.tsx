"use client";

import { useActionState } from "react";
import {
  editarComponente,
  type EstadoFormulario,
} from "@/app/acciones/inventario";
import type {
  EstadoComponente,
  TipoComponente,
} from "@/generated/prisma/enums";
import { TIPO_COMPONENTE } from "@/lib/estado";

type Props = {
  componente: {
    id: string;
    tipo: TipoComponente;
    codigoPatrimonial: string | null;
    numeroSerie: string | null;
    marca: string | null;
    modelo: string | null;
    descripcion: string | null;
    estado: EstadoComponente;
  };
};

export function EditarComponente({ componente }: Props) {
  const [estado, accion, pendiente] = useActionState<
    EstadoFormulario,
    FormData
  >(editarComponente, {});

  const valores = estado.valores ?? {};
  const errores = estado.errores ?? {};

  return (
    <details className="mt-2 rounded-lg border border-borde p-3">
      <summary className="cursor-pointer text-xs font-semibold text-acento">
        Editar componente
      </summary>

      {/*
        El key vuelve a crear el formulario cuando cambian los datos del
        componente (por ejemplo, después de guardar y refrescar). Sin esto,
        React 19 resetea el form al terminar la acción y el <select> vuelve
        a mostrar el tipo anterior, porque no actualiza su defaultValue.
      */}
      <form
        key={JSON.stringify(componente)}
        action={accion}
        className="mt-4 grid gap-3 sm:grid-cols-2"
      >
        <input type="hidden" name="id" value={componente.id} />

        <div>
          <label htmlFor={`tipo-${componente.id}`} className="etiqueta">
            Tipo
          </label>
          <select
            id={`tipo-${componente.id}`}
            name="tipo"
            className="campo"
            defaultValue={valores.tipo ?? componente.tipo}
          >
            {Object.entries(TIPO_COMPONENTE).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </select>
          {errores.tipo && (
            <p className="mt-1 text-xs text-ocupada-tinta">{errores.tipo}</p>
          )}
        </div>

        <div>
          <label htmlFor={`codigo-${componente.id}`} className="etiqueta">
            Código patrimonial
          </label>
          <input
            id={`codigo-${componente.id}`}
            name="codigoPatrimonial"
            className="campo"
            defaultValue={
              valores.codigoPatrimonial ?? componente.codigoPatrimonial ?? ""
            }
          />
          {errores.codigoPatrimonial && (
            <p className="mt-1 text-xs text-ocupada-tinta">
              {errores.codigoPatrimonial}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`marca-${componente.id}`} className="etiqueta">
            Marca
          </label>
          <input
            id={`marca-${componente.id}`}
            name="marca"
            className="campo"
            defaultValue={valores.marca ?? componente.marca ?? ""}
          />
          {errores.marca && (
            <p className="mt-1 text-xs text-ocupada-tinta">{errores.marca}</p>
          )}
        </div>

        <div>
          <label htmlFor={`modelo-${componente.id}`} className="etiqueta">
            Modelo
          </label>
          <input
            id={`modelo-${componente.id}`}
            name="modelo"
            className="campo"
            defaultValue={valores.modelo ?? componente.modelo ?? ""}
          />
          {errores.modelo && (
            <p className="mt-1 text-xs text-ocupada-tinta">{errores.modelo}</p>
          )}
        </div>

        <div>
          <label htmlFor={`serie-${componente.id}`} className="etiqueta">
            Número de serie
          </label>
          <input
            id={`serie-${componente.id}`}
            name="numeroSerie"
            className="campo"
            defaultValue={valores.numeroSerie ?? componente.numeroSerie ?? ""}
          />
          {errores.numeroSerie && (
            <p className="mt-1 text-xs text-ocupada-tinta">
              {errores.numeroSerie}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`estado-${componente.id}`} className="etiqueta">
            Estado
          </label>
          <select
            id={`estado-${componente.id}`}
            name="estado"
            className="campo"
            defaultValue={valores.estado ?? componente.estado}
          >
            <option value="OPERATIVO">Operativo</option>
            <option value="DANADO">Dañado</option>
            <option value="RETIRADO">Retirado</option>
          </select>
          {errores.estado && (
            <p className="mt-1 text-xs text-ocupada-tinta">{errores.estado}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`descripcion-${componente.id}`} className="etiqueta">
            Descripción
          </label>
          <input
            id={`descripcion-${componente.id}`}
            name="descripcion"
            className="campo"
            defaultValue={valores.descripcion ?? componente.descripcion ?? ""}
          />
          {errores.descripcion && (
            <p className="mt-1 text-xs text-ocupada-tinta">
              {errores.descripcion}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          {estado.error && (
            <p role="alert" className="mb-2 text-sm text-ocupada-tinta">
              {estado.error}
            </p>
          )}

          {estado.mensaje && (
            <p role="status" className="mb-2 text-sm text-disponible-tinta">
              {estado.mensaje}
            </p>
          )}

          <button
            type="submit"
            disabled={pendiente}
            className="boton-primario w-full sm:w-auto"
          >
            {pendiente ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </form>
    </details>
  );
}
