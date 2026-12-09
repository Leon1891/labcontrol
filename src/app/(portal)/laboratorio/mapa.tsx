"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, DoorOpen, FileText, Loader2, LogIn, LogOut, MapPinOff, MousePointerClick, RefreshCw, X } from "lucide-react";
import { MAPA } from "@/lib/mapa";
import { ESTADO_VISUAL, type EstadoVisual } from "@/lib/estado";
import type { EstacionMapa, PosicionMapa } from "@/lib/consultas";
import { PlanoBase, PosicionVacia } from "./plano";
import { liberarEstacion, registrarEntrada, registrarSalida, usarEstaciones, type EstadoAccion } from "@/app/acciones/laboratorio";
import { reportarFalla } from "@/app/acciones/incidencias";

const RELLENO: Record<EstadoVisual, { fondo: string; borde: string; texto: string }> = {
  disponible: { fondo: "#E9F6EE", borde: "#9BD3AE", texto: "#2F6B45" },
  ocupada: { fondo: "#FBEEEE", borde: "#E9A1A1", texto: "#8C3B3B" },
  falla: { fondo: "#FCF6E3", borde: "#F0D58C", texto: "#7A5D12" },
  mantenimiento: { fondo: "#F1F3F6", borde: "#C5CDD8", texto: "#4A5566" },
  fuera_servicio: { fondo: "#E2E6EC", borde: "#4A5566", texto: "#2E3744" },
};

const ETIQUETA_CORTA: Record<EstadoVisual, string> = { disponible: "Libre", ocupada: "En uso", falla: "Falla", mantenimiento: "Mant.", fuera_servicio: "Fuera" };

/** ACC-07: el mapa se actualiza solo mientras la pestaña está visible. */
const ACTUALIZAR_CADA_MS = 20_000;

type Props = { estaciones: EstacionMapa[]; posiciones: PosicionMapa[]; entradaAbierta: string | null; modoFalla: boolean; actualizado: string };

export function MapaLaboratorio({ estaciones, posiciones, entradaAbierta, modoFalla, actualizado }: Props) {
  const router = useRouter();
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [resultado, setResultado] = useState<EstadoAccion | null>(null);
  const [pendiente, iniciar] = useTransition();
  const [falla, setFalla] = useState<{ abierta: boolean; texto: string }>({ abierta: modoFalla, texto: "" });

  // Refresco periódico (re-consulta el servidor sin recargar la página ni perder la selección).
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

  const porId = useMemo(() => new Map(estaciones.map((e) => [e.id, e])), [estaciones]);
  const ubicadas = estaciones.filter((e) => e.posX !== null && e.posY !== null);
  const sinUbicacion = estaciones.filter((e) => e.posX === null);
  const ocupadas = new Set(ubicadas.map((e) => e.posicionId));
  const resumen = (cat: EstacionMapa["categoria"]) => {
    const l = ubicadas.filter((e) => e.categoria === cat);
    return { total: l.length, libres: l.filter((e) => e.estado === "disponible").length, enUso: l.filter((e) => e.estado === "ocupada").length };
  };
  const lab = resumen("LABORATORIO");
  const pr = resumen("PRACTICAS");
  const seleccionadas = seleccion.map((id) => porId.get(id)).filter((e): e is EstacionMapa => Boolean(e));
  const mias = estaciones.filter((e) => e.usoPropioId);

  function alternar(e: EstacionMapa) {
    setResultado(null);
    setSeleccion((s) => (s.includes(e.id) ? s.filter((x) => x !== e.id) : falla.abierta ? [e.id] : [...s, e.id]));
  }

  function ejecutar(fn: () => Promise<EstadoAccion>, limpiar = true) {
    iniciar(async () => {
      const r = await fn();
      setResultado(r);
      if (r.ok && limpiar) setSeleccion([]);
      router.refresh();
    });
  }

  const disponiblesSel = seleccionadas.filter((e) => e.estado === "disponible");

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="tarjeta p-3 sm:p-4">
        <p className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11.5px] text-tenue" aria-label="Disponibilidad por área">
          <span><b className="font-semibold text-tinta">Laboratorio:</b> {lab.libres} libres · {lab.enUso} en uso · {lab.total} ubicadas</span>
          <span><b className="font-semibold text-tinta">Prácticas:</b> {pr.libres} libres · {pr.enUso} en uso · {pr.total} ubicados</span>
        </p>
        <PlanoBase etiqueta="Plano del laboratorio en forma de L">
          {posiciones.filter((p) => !ocupadas.has(p.id)).map((p) => (
            <PosicionVacia key={p.id} x={p.x} y={p.y} codigo={p.codigo} />
          ))}
          {ubicadas.map((e) => {
            if (e.posX === null || e.posY === null) return null;
            const sel = seleccion.includes(e.id);
            const c = RELLENO[e.estado];
            const { ancho, alto } = MAPA.estacion;
            return (
              <g
                key={e.id}
                role="button"
                tabIndex={0}
                aria-pressed={sel}
                aria-label={`${e.nombre}, posición ${e.posicionCodigo}, ${ESTADO_VISUAL[e.estado].etiqueta}${e.usoPropioId ? ", en uso por ti" : ""}`}
                onClick={() => alternar(e)}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    alternar(e);
                  }
                }}
                className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[#142B49]"
              >
                <rect x={e.posX} y={e.posY} width={ancho} height={alto} rx="7" fill={sel ? "#E7F0FB" : c.fondo} stroke={sel ? "#3E6DAE" : c.borde} strokeWidth={sel ? 2.5 : 1.5} strokeDasharray={!sel && e.estado === "fuera_servicio" ? "4 3" : undefined} style={{ transition: "all .15s" }} />
                <text x={e.posX + ancho / 2} y={e.posY + 13.5} textAnchor="middle" fontSize={e.numero.length > 3 ? 10 : 12} fontWeight="650" fill={sel ? "#142B49" : c.texto}>{e.numero}</text>
                <text x={e.posX + ancho / 2} y={e.posY + 25} textAnchor="middle" fontSize="8.5" fill={sel ? "#142B49" : c.texto}>
                  {sel ? "Elegida" : `${ESTADO_VISUAL[e.estado].simbolo} ${ETIQUETA_CORTA[e.estado]}`}
                </text>
                {e.usoPropioId && <circle cx={e.posX + ancho - 4} cy={e.posY + 4} r="4" fill="#D4AF37" stroke="#fff" strokeWidth="1.5" />}
              </g>
            );
          })}
        </PlanoBase>
        <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-[11.5px] text-tenue" aria-label="Leyenda">
          {(Object.keys(ESTADO_VISUAL) as EstadoVisual[]).map((k) => (
            <li key={k} className="flex items-center gap-1.5"><span aria-hidden className={`size-2.5 rounded ${ESTADO_VISUAL[k].punto}`} />{ESTADO_VISUAL[k].etiqueta}</li>
          ))}
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded border-2 border-[#3E6DAE] bg-seleccion-fondo" />Seleccionada</li>
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-dorado" />En uso por ti</li>
        </ul>
        <p className="mt-2 text-center text-[11px] text-sutil">Las posiciones vacías se muestran punteadas. La distribución se organiza desde «Editar distribución».</p>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-[11px] text-sutil" role="status">
          <RefreshCw className="size-3" aria-hidden /> Actualizado a las {actualizado} · se actualiza solo cada {ACTUALIZAR_CADA_MS / 1000} s
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <section className="tarjeta p-5" aria-label="Registro de presencia">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold">Tu presencia</h2>
              <p className="text-xs text-tenue">{entradaAbierta ? `Entrada registrada a las ${entradaAbierta}` : "Aún no registras tu entrada"}</p>
            </div>
            {entradaAbierta ? (
              <button className="boton-secundario" disabled={pendiente} onClick={() => ejecutar(registrarSalida)}>
                <LogOut className="size-4" aria-hidden /> Registrar salida
              </button>
            ) : (
              <button className="boton-primario" disabled={pendiente} onClick={() => ejecutar(registrarEntrada)}>
                <LogIn className="size-4" aria-hidden /> Registrar entrada
              </button>
            )}
          </div>
        </section>

        <section className="tarjeta p-5" aria-live="polite">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">{falla.abierta ? "Reportar una falla" : "Selección"}</h2>
            <button
              className="boton-fantasma px-2 py-1 text-xs"
              onClick={() => {
                setFalla((f) => ({ abierta: !f.abierta, texto: "" }));
                setSeleccion([]);
                setResultado(null);
              }}
            >
              {falla.abierta ? <><X className="size-3.5" aria-hidden /> Cancelar</> : <><AlertTriangle className="size-3.5" aria-hidden /> Reportar falla</>}
            </button>
          </div>

          {seleccionadas.length === 0 ? (
            <p className="flex items-center gap-2 rounded-xl bg-niebla px-3 py-3 text-sm text-tenue">
              <MousePointerClick className="size-4 shrink-0" aria-hidden />
              {falla.abierta ? "Toca en el mapa la computadora con falla." : "Toca una o varias computadoras en el mapa."}
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {seleccionadas.map((e) => (
                <li key={e.id} className="flex items-center gap-1.5 rounded-lg border border-[#3E6DAE]/40 bg-seleccion-fondo px-2.5 py-1 text-xs font-medium">
                  {e.codigo}
                  <span className="text-tenue">· {ESTADO_VISUAL[e.estado].etiqueta}</span>
                  <button aria-label={`Quitar ${e.codigo}`} onClick={() => alternar(e)} className="text-sutil hover:text-tinta"><X className="size-3" /></button>
                </li>
              ))}
            </ul>
          )}

          {!falla.abierta && seleccionadas.length === 1 && <DetalleEstacion e={seleccionadas[0]} />}

          {falla.abierta ? (
            <form
              className="mt-4"
              onSubmit={(ev) => {
                ev.preventDefault();
                const e = seleccionadas[0];
                if (!e) return setResultado({ error: "Selecciona la computadora en el mapa." });
                ejecutar(async () => {
                  const r = await reportarFalla(e.id, falla.texto);
                  if (r.ok) setFalla({ abierta: false, texto: "" });
                  return r;
                });
              }}
            >
              <label htmlFor="desc-falla" className="etiqueta">¿Qué ocurre?</label>
              <textarea id="desc-falla" rows={3} maxLength={1000} className="campo resize-none" placeholder="Ej.: el teclado no responde" value={falla.texto} onChange={(ev) => setFalla((f) => ({ ...f, texto: ev.target.value }))} />
              <button className="boton-primario mt-3 w-full" disabled={pendiente}>
                {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />} Enviar reporte
              </button>
            </form>
          ) : (
            <div className="mt-4 grid gap-2">
              <button
                className="boton-primario w-full"
                disabled={pendiente || disponiblesSel.length === 0 || !entradaAbierta}
                onClick={() => ejecutar(() => usarEstaciones(disponiblesSel.map((e) => e.id)))}
              >
                {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />}
                Usar {disponiblesSel.length > 0 ? `${disponiblesSel.length} computadora${disponiblesSel.length > 1 ? "s" : ""}` : "computadoras"}
              </button>
              {!entradaAbierta && <p className="text-center text-xs text-sutil">Registra tu entrada para usar computadoras.</p>}
              {seleccionadas.length > disponiblesSel.length && <p className="text-center text-xs text-sutil">Solo se registran las estaciones disponibles.</p>}
            </div>
          )}
          {resultado && (
            <p role={resultado.error ? "alert" : "status"} className={`mt-3 rounded-lg px-3 py-2 text-sm ${resultado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>
              {resultado.error ?? resultado.mensaje}
            </p>
          )}
        </section>

        {sinUbicacion.length > 0 && (
          <section className="tarjeta p-5" aria-label="Computadoras sin ubicación asignada">
            <h2 className="mb-1 flex items-center gap-2 text-[15px] font-semibold"><MapPinOff className="size-4 text-sutil" aria-hidden /> Computadoras sin ubicación asignada</h2>
            <p className="mb-3 text-xs text-tenue">Están en el inventario, pero aún no tienen un lugar en el plano.</p>
            <ul className="flex flex-wrap gap-1.5">
              {sinUbicacion.map((e) => (
                <li key={e.id}>
                  <Link href={`/inventario/${encodeURIComponent(e.codigo)}`} className="inline-flex items-center gap-1 rounded-lg border border-borde bg-white px-2 py-1 text-xs font-medium hover:border-institucional">
                    {e.categoria === "PRACTICAS" ? e.codigo : `Caja ${e.numero}`}
                    {e.componentesPendientes > 0 && <span className="text-[10px] text-falla-tinta" title="Datos pendientes">•</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="tarjeta p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Computadoras en uso por ti</h2>
          {mias.length === 0 ? (
            <p className="text-sm text-sutil">Ninguna por ahora.</p>
          ) : (
            <ul className="divide-y divide-borde">
              {mias.map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2">
                  <span className="text-sm font-medium">{e.nombre}</span>
                  <button className="boton-secundario px-3 py-1.5 text-xs" disabled={pendiente} onClick={() => ejecutar(() => liberarEstacion(e.usoPropioId!), false)}>
                    <DoorOpen className="size-3.5" aria-hidden /> Liberar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** ACC-07: información de la estación seleccionada (el mapa solo es visible para el personal). */
function DetalleEstacion({ e }: { e: EstacionMapa }) {
  const v = ESTADO_VISUAL[e.estado];
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-xl bg-niebla px-3 py-3 text-xs">
      <dt className="text-sutil">Equipo</dt>
      <dd className="font-medium">{e.nombre}{e.esSintetica && <span className="ml-1 text-[10px] text-sutil">(demostración)</span>}</dd>
      {e.codigoPatrimonial && (
        <>
          <dt className="text-sutil">Código</dt>
          <dd className="font-mono">{e.codigoPatrimonial}</dd>
        </>
      )}
      <dt className="text-sutil">Estado</dt>
      <dd><span className={`rounded-md px-1.5 py-0.5 font-medium ${v.chip}`}>{v.simbolo} {v.etiqueta}</span></dd>
      {e.ubicacion && (
        <>
          <dt className="text-sutil">Ubicación</dt>
          <dd>{e.ubicacion}</dd>
        </>
      )}
      <dt className="text-sutil">En uso por</dt>
      <dd>{e.usoPropioId ? "Ti" : (e.ocupadaPor ?? (e.estado === "ocupada" ? "Otra persona" : "Nadie"))}</dd>
      <dt className="text-sutil">Incidencias</dt>
      <dd>{e.incidenciasAbiertas === 0 ? "Ninguna abierta" : `${e.incidenciasAbiertas} sin resolver`}</dd>
      {e.componentesPendientes > 0 && (
        <>
          <dt className="text-sutil">Inventario</dt>
          <dd>
            <Link href={`/inventario/pendientes?q=${encodeURIComponent(e.codigo)}`} className="text-falla-tinta hover:underline">
              {e.componentesPendientes} código(s) pendiente(s) de registrar o verificar
            </Link>
            <span className="block text-[10.5px] text-sutil">No impide usar la computadora.</span>
          </dd>
        </>
      )}
      <dd className="col-span-2 mt-1">
        <Link href={`/inventario/${encodeURIComponent(e.codigo)}`} className="inline-flex items-center gap-1 font-medium text-institucional hover:underline">
          <FileText className="size-3.5" aria-hidden /> Ver ficha técnica
        </Link>
      </dd>
    </dl>
  );
}