"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, DoorOpen, Loader2, LogIn, LogOut, RefreshCw } from "lucide-react";
import { liberarEstacion, registrarEntrada, registrarSalida, usarEstaciones, type EstadoAccion } from "@/app/acciones/laboratorio";
import { salirRegistro } from "./acciones";

type Props = {
  nombre: string;
  entradaAbierta: string | null;
  disponibles: { id: string; numero: string }[];
  enUso: { usoId: string; nombre: string }[];
    actualizado: string;
  historial: { id: string; texto: string; duracion: string }[];
};

const ACTUALIZAR_CADA_MS = 20_000;

/**
 * ACC-03: pantalla simplificada del estudiante en el teléfono.
 * 1) Registrar entrada · 2) Elegir UNA estación libre · 3) Liberarla · 4) Registrar salida.
 * Las reglas se validan en el servidor (Server Actions) y en la base de datos (RLS e índices).
 */
export function PanelEstudiante({ nombre, entradaAbierta, disponibles, enUso, actualizado, historial }: Props) {
  const router = useRouter();
  const [observaciones, setObservaciones] = useState("");
  const [elegida, setElegida] = useState<string | null>(null);
  const [resultado, setResultado] = useState<EstadoAccion | null>(null);
  const [pendiente, iniciar] = useTransition();

  // La disponibilidad cambia mientras el estudiante elige: se actualiza sola.
  useEffect(() => {
    const refrescar = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = setInterval(refrescar, ACTUALIZAR_CADA_MS);
    document.addEventListener("visibilitychange", refrescar);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refrescar);
    };
  }, [router]);

  function ejecutar(fn: () => Promise<EstadoAccion>) {
    iniciar(async () => {
      const r = await fn();
      setResultado(r);
      if (r.ok) setElegida(null);
      router.refresh();
    });
  }

  const primerNombre = nombre.split(" ")[0];
  const usando = enUso[0];

  return (
    <div className="grid gap-4">
      <section className="tarjeta p-5">
        <p className="text-sm">Hola, <b className="font-medium">{primerNombre}</b>.</p>
        <p className="mt-0.5 text-xs text-tenue">{entradaAbierta ? `Entrada registrada a las ${entradaAbierta}.` : "Aún no registras tu entrada."}</p>
        {!entradaAbierta && (
          <button className="boton-primario mt-4 w-full" disabled={pendiente} onClick={() => ejecutar(registrarEntrada)}>
            {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LogIn className="size-4" aria-hidden />} Registrar entrada
          </button>
        )}
      </section>

      {entradaAbierta && usando && (
        <section className="tarjeta p-5" aria-label="Tu computadora">
          <h2 className="text-[15px] font-semibold">Tu computadora</h2>
          <p className="mt-2 rounded-xl bg-ocupada-fondo px-3 py-3 text-center text-lg font-semibold text-ocupada-tinta">{usando.nombre}</p>
          <label htmlFor="observaciones" className="etiqueta mt-3">Observaciones (opcional)</label>
          <textarea
            id="observaciones"
            rows={2}
            maxLength={300}
            value={observaciones}
            onChange={(ev) => setObservaciones(ev.target.value)}
            className="campo resize-none text-sm"
            placeholder="Ej.: el mouse falla a ratos"
          />
          <button className="boton-secundario mt-3 w-full" disabled={pendiente} onClick={() => ejecutar(() => liberarEstacion(usando.usoId, observaciones))}>
            <DoorOpen className="size-4" aria-hidden /> Liberar computadora
          </button>
        </section>
      )}

      {entradaAbierta && !usando && (
        <section className="tarjeta p-5" aria-label="Elegir computadora">
          <h2 className="text-[15px] font-semibold">Elige una computadora libre</h2>
          {disponibles.length === 0 ? (
            <p className="mt-2 text-sm text-tenue">No hay computadoras libres en este momento.</p>
          ) : (
            <ul className="mt-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Computadoras libres">
              {disponibles.map((e) => (
                <li key={e.id}>
                  <button
                    role="radio"
                    aria-checked={elegida === e.id}
                    aria-label={`Computadora ${e.numero}`}
                    onClick={() => setElegida(e.id)}
                    className={`w-full rounded-xl border py-3 text-center text-base font-semibold transition ${
                      elegida === e.id ? "border-[#3E6DAE] bg-seleccion-fondo text-institucional" : "border-[#9BD3AE] bg-disponible-fondo text-disponible-tinta"
                    }`}
                  >
                    {e.numero}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button className="boton-primario mt-4 w-full" disabled={pendiente || !elegida} onClick={() => elegida && ejecutar(() => usarEstaciones([elegida]))}>
            {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />} Usar esta computadora
          </button>
        </section>
      )}

      {resultado && (
        <p role={resultado.error ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${resultado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>
          {resultado.error ?? resultado.mensaje}
        </p>
      )}

            {historial.length > 0 && (
        <section className="tarjeta p-5" aria-label="Tus últimos usos">
          <h2 className="text-[15px] font-semibold">Tus últimos usos</h2>
          <ul className="mt-2 divide-y divide-borde text-sm">
            {historial.map((h) => (
              <li key={h.id} className="flex justify-between gap-3 py-2">
                <span>{h.texto}</span>
                <span className="shrink-0 text-tenue tabular-nums">{h.duracion}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      
      <div className="grid gap-2">
        {entradaAbierta && (
          <button className="boton-secundario w-full" disabled={pendiente} onClick={() => ejecutar(registrarSalida)}>
            <LogOut className="size-4" aria-hidden /> Registrar salida del laboratorio
          </button>
        )}
        <form action={salirRegistro}>
          <button className="boton-fantasma w-full text-xs">Cerrar sesión</button>
        </form>
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-sutil" role="status">
          <RefreshCw className="size-3" aria-hidden /> Actualizado a las {actualizado}
        </p>
      </div>
    </div>
  );
}