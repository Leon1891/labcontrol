"use client";

import { useActionState } from "react";
import { Aviso } from "@/components/ui";
import { asignarIncidencia, cambiarEstadoIncidencia, comentarIncidencia } from "@/app/acciones/incidencias";
import type { EstadoAccion } from "@/app/acciones/laboratorio";
import type { EstadoIncidencia } from "@/generated/prisma/enums";

const INICIAL: EstadoAccion = {};

function Mensaje({ r }: { r: EstadoAccion }) {
  if (r.error) return <Aviso tipo="error">{r.error}</Aviso>;
  if (r.ok && r.mensaje) return <Aviso tipo="ok">{r.mensaje}</Aviso>;
  return null;
}

/** Pasar a «En proceso» o resolver (al resolver, el detalle de la reparación es obligatorio). */
export function FormEstado({ incidenciaId, estado }: { incidenciaId: string; estado: EstadoIncidencia }) {
  const [r, accion, pendiente] = useActionState(cambiarEstadoIncidencia, INICIAL);
  return (
    <form action={accion} className="grid gap-2">
      <input type="hidden" name="incidenciaId" value={incidenciaId} />
      <label className="grid gap-1 text-xs text-sutil">
        Detalle de la reparación (obligatorio al resolver)
        <textarea name="detalle" rows={3} maxLength={1000} className="campo" placeholder="Qué se revisó o se reparó" />
      </label>
      <div className="flex flex-wrap gap-2">
        {estado === "ABIERTA" && (
          <button name="estado" value="EN_PROCESO" disabled={pendiente} className="boton-secundario">
            Pasar a en proceso
          </button>
        )}
        <button name="estado" value="RESUELTA" disabled={pendiente} className="boton-secundario">
          Marcar como resuelta
        </button>
      </div>
      <Mensaje r={r} />
    </form>
  );
}

export function FormComentario({ incidenciaId }: { incidenciaId: string }) {
  const [r, accion, pendiente] = useActionState(comentarIncidencia, INICIAL);
  return (
    <form action={accion} className="grid gap-2">
      <input type="hidden" name="incidenciaId" value={incidenciaId} />
      <label className="grid gap-1 text-xs text-sutil">
        Comentario
        <textarea name="comentario" rows={2} maxLength={1000} required minLength={2} className="campo" />
      </label>
      <div>
        <button disabled={pendiente} className="boton-secundario">
          Agregar comentario
        </button>
      </div>
      <Mensaje r={r} />
    </form>
  );
}

/**
 * El administrador elige a cualquier persona del personal; el ingeniero solo puede asignársela
 * a sí mismo o retirar la asignación.
 */
export function FormAsignacion({
  incidenciaId,
  asignadaAId,
  usuarioActualId,
  esAdmin,
  personal,
}: {
  incidenciaId: string;
  asignadaAId: string | null;
  usuarioActualId: string;
  esAdmin: boolean;
  personal: { id: string; nombre: string }[];
}) {
  const [r, accion, pendiente] = useActionState(asignarIncidencia, INICIAL);
  return (
    <form action={accion} className="grid gap-2">
      <input type="hidden" name="incidenciaId" value={incidenciaId} />
      {esAdmin ? (
        <div className="flex flex-wrap gap-2">
          <select name="asignadaAId" defaultValue={asignadaAId ?? ""} className="campo min-w-0 flex-1" aria-label="Asignar a">
            <option value="">Sin asignar</option>
            {personal.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
          <button disabled={pendiente} className="boton-secundario">
            Guardar asignación
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {asignadaAId !== usuarioActualId && (
            <button name="asignadaAId" value={usuarioActualId} disabled={pendiente} className="boton-secundario">
              Asignármela
            </button>
          )}
          {asignadaAId && (
            <button name="asignadaAId" value="" disabled={pendiente} className="boton-fantasma px-3 py-2 text-sm">
              Quitar asignación
            </button>
          )}
        </div>
      )}
      <Mensaje r={r} />
    </form>
  );
}
