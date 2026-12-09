"use client";

import { useActionState } from "react";
import { Loader2, Pencil, Save } from "lucide-react";
import { editarComponente, type EstadoFormulario } from "@/app/acciones/inventario";
import type { EstadoComponente, TipoComponente } from "@/generated/prisma/enums";
import { TIPO_COMPONENTE } from "@/lib/estado";

type Props = {
  componente: {
    id: string;
    tipo: TipoComponente;
    codigoPatrimonial: string | null;
    numeroSerie: string | null;
    numeroParte?: string | null;
    marca: string | null;
    modelo: string | null;
    descripcion: string | null;
    estado: EstadoComponente;
    pendiente?: boolean;
    porVerificar?: boolean;
    notaVerificacion?: string | null;
  };
  /** Texto del resumen desplegable. */
  etiqueta?: string;
  /** Abre el formulario de entrada (p. ej. en el panel de pendientes). */
  abierto?: boolean;
};

/**
 * Edición de un componente (solo administradores; el servidor lo valida de nuevo).
 * Un campo vacío significa «Pendiente de registrar»: nunca se escribe «pendiente» como código.
 */
export function EditarComponente({ componente: c, etiqueta = "Editar componente", abierto = false }: Props) {
  const [estado, accion, guardando] = useActionState<EstadoFormulario, FormData>(editarComponente, {});
  const valores = estado.valores ?? {};
  const errores = estado.errores ?? {};
  const id = (campo: string) => `${campo}-${c.id}`;
  const error = (campo: string) =>
    errores[campo] ? (
      <p id={id(`${campo}-error`)} className="mt-1 text-xs text-ocupada-tinta">
        {errores[campo]}
      </p>
    ) : null;
  const marcadoVerificar = valores.porVerificar !== undefined ? valores.porVerificar === "on" : Boolean(c.porVerificar);

  return (
    <details className="group mt-2 rounded-lg border border-borde bg-white" open={abierto || Boolean(estado.error)}>
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs font-semibold text-institucional hover:underline">
        <Pencil className="size-3.5" aria-hidden /> {etiqueta}
      </summary>

      {/* El key recrea el formulario cuando cambian los datos guardados (React 19 reinicia los formularios tras la acción). */}
      <form key={JSON.stringify(c)} action={accion} className="grid gap-3 border-t border-borde p-3 sm:grid-cols-2" noValidate>
        <input type="hidden" name="id" value={c.id} />

        <div>
          <label htmlFor={id("tipo")} className="etiqueta">Tipo</label>
          <select id={id("tipo")} name="tipo" className="campo" defaultValue={valores.tipo ?? c.tipo}>
            {Object.entries(TIPO_COMPONENTE).map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>
          {error("tipo")}
        </div>

        <div>
          <label htmlFor={id("estado")} className="etiqueta">Estado físico</label>
          <select id={id("estado")} name="estado" className="campo" defaultValue={valores.estado ?? c.estado}>
            <option value="OPERATIVO">Operativo</option>
            <option value="DANADO">Dañado</option>
            <option value="RETIRADO">Retirado</option>
          </select>
        </div>

        <div>
          <label htmlFor={id("codigoPatrimonial")} className="etiqueta">Código de inventario (patrimonial)</label>
          <input
            id={id("codigoPatrimonial")}
            name="codigoPatrimonial"
            className="campo font-mono"
            placeholder="Pendiente de registrar"
            autoComplete="off"
            aria-invalid={Boolean(errores.codigoPatrimonial)}
            defaultValue={valores.codigoPatrimonial ?? c.codigoPatrimonial ?? ""}
          />
          {error("codigoPatrimonial") ?? <p className="mt-1 text-xs text-sutil">Ej.: G-16032. Debe ser único.</p>}
        </div>

        <div>
          <label htmlFor={id("numeroSerie")} className="etiqueta">Número de serie / etiqueta del fabricante</label>
          <input
            id={id("numeroSerie")}
            name="numeroSerie"
            className="campo font-mono"
            placeholder="Pendiente de registrar"
            autoComplete="off"
            aria-invalid={Boolean(errores.numeroSerie)}
            defaultValue={valores.numeroSerie ?? c.numeroSerie ?? ""}
          />
          {error("numeroSerie") ?? <p className="mt-1 text-xs text-sutil">Ej.: CN-00FKKK-… o VN-0RG4V6-… Debe ser único.</p>}
        </div>

        <div>
          <label htmlFor={id("marca")} className="etiqueta">Marca</label>
          <input id={id("marca")} name="marca" className="campo" defaultValue={valores.marca ?? c.marca ?? ""} />
          {error("marca")}
        </div>

        <div>
          <label htmlFor={id("modelo")} className="etiqueta">Modelo</label>
          <input id={id("modelo")} name="modelo" className="campo" defaultValue={valores.modelo ?? c.modelo ?? ""} placeholder="Ej.: P2725H" />
          {error("modelo")}
        </div>

        <div>
          <label htmlFor={id("numeroParte")} className="etiqueta">Número de parte (DP/N)</label>
          <input id={id("numeroParte")} name="numeroParte" className="campo font-mono" defaultValue={valores.numeroParte ?? c.numeroParte ?? ""} />
          <p className="mt-1 text-xs text-sutil">Identifica el modelo, no la unidad: no sustituye al código.</p>
        </div>

        <div>
          <label htmlFor={id("descripcion")} className="etiqueta">Descripción / observaciones</label>
          <input id={id("descripcion")} name="descripcion" className="campo" defaultValue={valores.descripcion ?? c.descripcion ?? ""} />
          {error("descripcion")}
        </div>

        <fieldset className="rounded-lg border border-dorado/40 bg-dorado/5 p-3 sm:col-span-2">
          <legend className="px-1 text-xs font-semibold text-tinta">Verificación física</legend>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="porVerificar" defaultChecked={marcadoVerificar} className="mt-0.5 size-4 accent-current" />
            <span>
              <span className="font-medium">Pendiente de verificación</span>
              <span className="block text-xs text-tenue">Márquelo si el código está registrado pero falta confirmarlo con la etiqueta. Desmárquelo al confirmarlo.</span>
            </span>
          </label>
          <label htmlFor={id("notaVerificacion")} className="etiqueta mt-2">Motivo de la verificación</label>
          <input
            id={id("notaVerificacion")}
            name="notaVerificacion"
            className="campo"
            maxLength={300}
            defaultValue={valores.notaVerificacion ?? c.notaVerificacion ?? ""}
            placeholder="Ej.: confirmar si es O (letra) o 0 (cero)"
          />
        </fieldset>

        <div className="sm:col-span-2">
          {(estado.error || estado.mensaje) && (
            <p role={estado.error ? "alert" : "status"} className={`mb-2 rounded-lg px-3 py-2 text-sm ${estado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>
              {estado.error ?? estado.mensaje}
            </p>
          )}
          <button type="submit" disabled={guardando} className="boton-primario w-full sm:w-auto">
            {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
            {guardando ? "Guardando…" : "Guardar cambios"}
          </button>
          <p className="mt-2 text-xs text-sutil">Se registra quién hizo el cambio y cuándo. Deje vacío un código que todavía no conoce.</p>
        </div>
      </form>
    </details>
  );
}
