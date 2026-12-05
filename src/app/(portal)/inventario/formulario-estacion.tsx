"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2, Save } from "lucide-react";
import { guardarEstacion, type EstadoFormulario } from "@/app/acciones/inventario";

export type DatosEstacion = {
  id: string;
  codigo: string;
  nombre: string;
  codigoPatrimonial: string | null;
  numeroSerie: string | null;
  numeroCaja: number | null;
  fabricante: string | null;
  modelo: string | null;
  estado: string;
  categoria: "LABORATORIO" | "PRACTICAS";
  ubicacion: string | null;
  notas: string | null;
  esExterna: boolean;
};

function Campo({ nombre, etiqueta, ayuda, error, ...rest }: { nombre: string; etiqueta: string; ayuda?: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={nombre} className="etiqueta">{etiqueta}</label>
      <input id={nombre} name={nombre} className="campo" aria-invalid={Boolean(error)} aria-describedby={`${nombre}-ayuda`} {...rest} />
      <p id={`${nombre}-ayuda`} className={`mt-1 text-xs ${error ? "text-ocupada-tinta" : "text-sutil"}`}>{error ?? ayuda}</p>
    </div>
  );
}

export function FormularioEstacion({ estacion }: { estacion?: DatosEstacion }) {
  const [estado, accion, pendiente] = useActionState<EstadoFormulario, FormData>(guardarEstacion, {});
  const e = estado.errores ?? {};
  const prev = estado.valores;
  // Valor inicial de cada campo: lo enviado (si hubo error) o el dato guardado.
  const dv = (k: string, original: string | number | null | undefined) => prev?.[k] ?? (original ?? "");
  return (
    <form key={JSON.stringify(prev ?? {})} action={accion} className="grid gap-6" noValidate>
      {estacion && <input type="hidden" name="id" value={estacion.id} />}
      <fieldset className="tarjeta grid gap-4 p-5 sm:grid-cols-2">
        <legend className="sr-only">Identificación</legend>
        <h2 className="text-[15px] font-semibold sm:col-span-2">Identificación</h2>
        <Campo nombre="codigo" etiqueta="Identificador lógico *" defaultValue={dv("codigo", estacion?.codigo)} placeholder="EST-40" required ayuda="Identificador de la estación dentro de LabControl." error={e.codigo} />
        <Campo nombre="nombre" etiqueta="Nombre *" defaultValue={dv("nombre", estacion?.nombre)} placeholder="Estación 40" required error={e.nombre} />
        <Campo nombre="codigoPatrimonial" etiqueta="Código patrimonial" defaultValue={dv("codigoPatrimonial", estacion?.codigoPatrimonial)} ayuda="Código institucional de inventario. Déjelo vacío si no está confirmado." error={e.codigoPatrimonial} />
        <Campo nombre="numeroSerie" etiqueta="Número de serie del fabricante" defaultValue={dv("numeroSerie", estacion?.numeroSerie)} error={e.numeroSerie} />
        <Campo nombre="numeroCaja" etiqueta="Número de caja" inputMode="numeric" defaultValue={dv("numeroCaja", estacion?.numeroCaja)} ayuda="No implica la ubicación física del equipo." error={e.numeroCaja} />
        <div>
          <label htmlFor="estado" className="etiqueta">Estado administrativo</label>
          <select id="estado" name="estado" defaultValue={dv("estado", estacion?.estado ?? "OPERATIVA")} className="campo">
            <option value="OPERATIVA">Operativa</option>
            <option value="FALLA">Con falla</option>
            <option value="MANTENIMIENTO">En mantenimiento</option>
            <option value="BAJA">De baja</option>
          </select>
          <p className="mt-1 text-xs text-sutil">La ocupación se calcula automáticamente.</p>
        </div>
      </fieldset>

      <fieldset className="tarjeta grid gap-4 p-5 sm:grid-cols-2">
        <legend className="sr-only">Datos registrados manualmente</legend>
        <h2 className="text-[15px] font-semibold sm:col-span-2">Datos registrados manualmente</h2>
        <Campo nombre="fabricante" etiqueta="Fabricante" defaultValue={dv("fabricante", estacion?.fabricante)} error={e.fabricante} />
        <Campo nombre="modelo" etiqueta="Modelo" defaultValue={dv("modelo", estacion?.modelo)} error={e.modelo} />
        <div className="sm:col-span-2">
          <label htmlFor="notas" className="etiqueta">Notas</label>
          <textarea id="notas" name="notas" rows={3} maxLength={1000} defaultValue={dv("notas", estacion?.notas)} className="campo resize-none" />
        </div>
      </fieldset>

      <fieldset className="tarjeta grid gap-4 p-5 sm:grid-cols-3">
        <legend className="sr-only">Categoría y ubicación</legend>
        <div className="sm:col-span-3">
          <h2 className="text-[15px] font-semibold">Categoría y ubicación</h2>
          <p className="text-xs text-sutil">
            La posición en el plano se asigna desde <Link href="/laboratorio?editar=1" className="font-medium text-institucional underline">Editar distribución</Link>, que guarda el historial de movimientos.
            {estacion && <> Ubicación actual: <b className="font-medium text-tinta">{estacion.ubicacion ?? "sin ubicación asignada"}</b>.</>}
          </p>
        </div>
        <div>
          <label htmlFor="categoria" className="etiqueta">Categoría</label>
          <select id="categoria" name="categoria" defaultValue={dv("categoria", estacion?.categoria ?? "LABORATORIO")} className="campo" aria-invalid={Boolean(e.categoria)}>
            <option value="LABORATORIO">Computadora del laboratorio</option>
            <option value="PRACTICAS">Equipo de prácticas</option>
          </select>
          {e.categoria && <p className="mt-1 text-xs text-ocupada-tinta">{e.categoria}</p>}
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-3">
          <input type="checkbox" name="esExterna" defaultChecked={prev ? prev.esExterna === "on" : estacion?.esExterna} className="size-4 accent-institucional" />
          Equipo externo de pruebas (no pertenece al laboratorio)
        </label>
      </fieldset>

      {estado.error && <p role="alert" className="rounded-lg bg-ocupada-fondo px-3 py-2 text-sm text-ocupada-tinta">{estado.error}</p>}
      <div className="flex justify-end">
        <button className="boton-primario w-full sm:w-auto" disabled={pendiente}>
          {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
          {estacion ? "Guardar cambios" : "Registrar equipo"}
        </button>
      </div>
    </form>
  );
}
