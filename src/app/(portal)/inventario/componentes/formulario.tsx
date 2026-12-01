"use client";

import { useActionState, useRef } from "react";
import { Loader2, Plus } from "lucide-react";
import { registrarComponente, type EstadoFormulario } from "@/app/acciones/inventario";
import { TIPO_COMPONENTE } from "@/lib/estado";

export function FormularioComponente({ estaciones }: { estaciones: { id: string; codigo: string }[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, accion, pendiente] = useActionState<EstadoFormulario, FormData>(async (prev, fd) => {
    const r = await registrarComponente(prev, fd);
    if (r.ok) ref.current?.reset();
    return r;
  }, {});
  const e = estado.errores ?? {};
  const prev = estado.valores ?? {};
  return (
    <form key={JSON.stringify(prev)} ref={ref} action={accion} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div>
        <label htmlFor="tipo" className="etiqueta">Tipo *</label>
        <select id="tipo" name="tipo" className="campo" defaultValue={prev.tipo ?? "MONITOR"}>
          {Object.entries(TIPO_COMPONENTE).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="codigoPatrimonial" className="etiqueta">Código patrimonial</label>
        <input id="codigoPatrimonial" name="codigoPatrimonial" defaultValue={prev.codigoPatrimonial} className="campo" aria-invalid={Boolean(e.codigoPatrimonial)} />
        <p className={`mt-1 text-xs ${e.codigoPatrimonial ? "text-ocupada-tinta" : "text-sutil"}`}>{e.codigoPatrimonial ?? "Opcional. Debe ser único."}</p>
      </div>
      <div>
        <label htmlFor="marca" className="etiqueta">Marca</label>
        <input id="marca" name="marca" defaultValue={prev.marca} className="campo" />
      </div>
      <div>
        <label htmlFor="modelo" className="etiqueta">Modelo</label>
        <input id="modelo" name="modelo" defaultValue={prev.modelo} className="campo" />
      </div>
      <div>
        <label htmlFor="numeroSerie" className="etiqueta">Número de serie</label>
        <input id="numeroSerie" name="numeroSerie" defaultValue={prev.numeroSerie} className="campo" />
      </div>
      <div>
        <label htmlFor="estacionId" className="etiqueta">Asociar a estación</label>
        <select id="estacionId" name="estacionId" className="campo" defaultValue={prev.estacionId ?? ""}>
          <option value="">Sin asociar por ahora</option>
          {estaciones.map((s) => <option key={s.id} value={s.id}>{s.codigo}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="descripcion" className="etiqueta">Descripción</label>
        <input id="descripcion" name="descripcion" defaultValue={prev.descripcion} className="campo" placeholder="Ej.: cable HDMI de 1.5 m" />
      </div>
      <div className="sm:col-span-2">
        {(estado.error || estado.mensaje) && (
          <p role={estado.error ? "alert" : "status"} className={`mb-3 rounded-lg px-3 py-2 text-sm ${estado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>{estado.error ?? estado.mensaje}</p>
        )}
        <button className="boton-primario w-full sm:w-auto" disabled={pendiente}>
          {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />} Registrar componente
        </button>
      </div>
    </form>
  );
}
