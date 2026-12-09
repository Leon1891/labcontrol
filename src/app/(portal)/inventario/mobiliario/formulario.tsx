"use client";

import { useActionState } from "react";
import { Loader2, Plus } from "lucide-react";
import { registrarMobiliario } from "@/app/acciones/mobiliario";
import type { EstadoFormulario } from "@/app/acciones/inventario";

export function FormularioMobiliario() {
  const [estado, accion, pendiente] = useActionState<EstadoFormulario, FormData>(registrarMobiliario, {});
  return (
    <form action={accion} className="grid gap-3 sm:grid-cols-[140px_1fr_1fr_auto] sm:items-end">
      <div>
        <label htmlFor="tipo" className="etiqueta">Tipo</label>
        <select id="tipo" name="tipo" className="campo" defaultValue="SILLA">
          <option value="SILLA">Silla</option>
          <option value="MESA">Mesa</option>
          <option value="OTRO">Otro</option>
        </select>
      </div>
      <div>
        <label htmlFor="codigoPatrimonial" className="etiqueta">Código de inventario</label>
        <input id="codigoPatrimonial" name="codigoPatrimonial" className="campo" maxLength={60} placeholder="Tal como aparece en la etiqueta" />
      </div>
      <div>
        <label htmlFor="notas" className="etiqueta">Notas</label>
        <input id="notas" name="notas" className="campo" maxLength={500} placeholder="Opcional" />
      </div>
      <button className="boton-primario" disabled={pendiente}>
        {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />} Registrar
      </button>
      {(estado.error || estado.mensaje) && (
        <p role={estado.error ? "alert" : "status"} className={`sm:col-span-4 rounded-lg px-3 py-2 text-sm ${estado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>
          {estado.error ?? estado.mensaje}
        </p>
      )}
    </form>
  );
}
