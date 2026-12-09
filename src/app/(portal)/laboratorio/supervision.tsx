"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, XCircle } from "lucide-react";
import { cerrarUsoAjeno, type EstadoAccion } from "@/app/acciones/laboratorio";

export type FilaSupervision = { id: string; estacion: string; nombre: string; rol: string; desde: string; duracion: string };

const ROL: Record<string, string> = { ADMINISTRADOR: "Administración", INGENIERO: "Docente", ESTUDIANTE: "Estudiante" };

/** ACC-05: sesiones de uso abiertas; el personal puede cerrar una indicando el motivo. */
export function Supervision({ filas }: { filas: FilaSupervision[] }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [resultado, setResultado] = useState<EstadoAccion | null>(null);
  const [pendiente, iniciar] = useTransition();

  function cerrar(id: string) {
    iniciar(async () => {
      const r = await cerrarUsoAjeno(id, motivo);
      setResultado(r);
      if (r.ok) {
        setAbierta(null);
        setMotivo("");
      }
      router.refresh();
    });
  }

  return (
    <section className="tarjeta mt-5 p-5" aria-labelledby="t-supervision">
      <h2 id="t-supervision" className="text-[15px] font-semibold">Sesiones de uso activas</h2>
      <p className="mb-3 text-xs text-tenue">Supervisión del personal. Cerrar una sesión ajena requiere un motivo y queda en la auditoría.</p>
      {resultado && (
        <p role={resultado.error ? "alert" : "status"} className={`mb-3 rounded-lg px-3 py-2 text-sm ${resultado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>
          {resultado.error ?? resultado.mensaje}
        </p>
      )}
      {filas.length === 0 ? (
        <p className="text-sm text-sutil">No hay computadoras en uso.</p>
      ) : (
        <ul className="divide-y divide-borde">
          {filas.map((f) => (
            <li key={f.id} className="py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 text-sm">
                  <span className="font-medium">{f.estacion}</span> · {f.nombre}
                  <span className="text-tenue"> · {ROL[f.rol] ?? "Usuario"}</span>
                  <p className="text-xs text-sutil">Desde las {f.desde} · {f.duracion}</p>
                </div>
                {abierta !== f.id && (
                  <button className="boton-secundario px-3 py-1.5 text-xs" onClick={() => { setAbierta(f.id); setMotivo(""); setResultado(null); }}>
                    <XCircle className="size-3.5" aria-hidden /> Cerrar
                  </button>
                )}
              </div>
              {abierta === f.id && (
                <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); cerrar(f.id); }}>
                  <label htmlFor={`motivo-${f.id}`} className="sr-only">Motivo del cierre</label>
                  <input id={`motivo-${f.id}`} className="campo min-w-0 flex-1 py-1.5 text-sm" maxLength={300} required autoFocus placeholder="Motivo (p. ej., el estudiante ya se retiró)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                  <button className="boton-primario px-3 py-1.5 text-xs" disabled={pendiente}>
                    {pendiente ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null} Confirmar
                  </button>
                  <button type="button" className="boton-fantasma px-2 py-1.5 text-xs" onClick={() => setAbierta(null)}>Cancelar</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}