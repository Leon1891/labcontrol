"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Hand, Loader2, MapPinOff, RotateCcw, Save, Search, Undo2, X } from "lucide-react";
import { MAPA } from "@/lib/mapa";
import type { EstacionMapa, PosicionMapa } from "@/lib/consultas";
import { guardarDistribucion } from "@/app/acciones/distribucion";
import { PlanoBase, PosicionVacia } from "./plano";

type Asignacion = Map<string, string | null>;
type Props = { version: number; posiciones: PosicionMapa[]; equipos: EstacionMapa[] };

const UMBRAL_ARRASTRE = 6; // px de pantalla antes de considerar que es un arrastre

const rotulo = (e: EstacionMapa) => (e.categoria === "PRACTICAS" ? e.codigo : e.numeroCaja ? `Caja ${e.numeroCaja}` : e.nombre);

/**
 * Editor de la distribución del mapa (solo administradores).
 * Funciona con mouse (arrastrar y soltar) y con toque (tocar la computadora y luego su destino),
 * por lo que también se usa desde un iPhone. Nada se guarda hasta pulsar «Guardar distribución».
 */
export function EditorDistribucion({ version, posiciones, equipos }: Props) {
  const router = useRouter();
  const inicial = useMemo<Asignacion>(() => new Map(equipos.map((e) => [e.id, e.posicionId])), [equipos]);
  const [asig, setAsig] = useState<Asignacion>(inicial);
  const [historial, setHistorial] = useState<Asignacion[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [aviso, setAviso] = useState<{ tipo: "error" | "ok" | "info"; texto: string; conflicto?: boolean } | null>(null);
  const [arrastre, setArrastre] = useState<{ id: string; x: number; y: number; activo: boolean } | null>(null);
  const [guardando, iniciar] = useTransition();
  const contenedor = useRef<HTMLDivElement>(null);
  const inicioPuntero = useRef<{ x: number; y: number } | null>(null);

  const porId = useMemo(() => new Map(equipos.map((e) => [e.id, e])), [equipos]);
  const posPorId = useMemo(() => new Map(posiciones.map((p) => [p.id, p])), [posiciones]);
  const ocupante = useMemo(() => {
    const m = new Map<string, string>();
    for (const [est, pos] of asig) if (pos) m.set(pos, est);
    return m;
  }, [asig]);

  const cambios = equipos.filter((e) => (asig.get(e.id) ?? null) !== (inicial.get(e.id) ?? null));
  const sinUbicar = equipos.filter((e) => !asig.get(e.id));
  const q = busqueda.trim().toLowerCase();
  const coincide = (e: EstacionMapa) =>
    !q || [e.codigo, e.nombre, e.codigoPatrimonial ?? "", e.numeroCaja ? `caja ${e.numeroCaja}` : "", e.numero].some((t) => t.toLowerCase().includes(q));
  const seleccionado = sel ? porId.get(sel) : undefined;

  function aplicar(nueva: Asignacion, texto: string) {
    setHistorial((h) => [...h, asig]);
    setAsig(nueva);
    setAviso({ tipo: "info", texto });
  }

  /** Mueve un equipo a una posición: si está ocupada, intercambia (atómico al guardar). */
  function mover(estId: string, posId: string) {
    const e = porId.get(estId);
    const p = posPorId.get(posId);
    if (!e || !p) return;
    if (e.enUso) return setAviso({ tipo: "error", texto: `${rotulo(e)} está en uso: espera a que se libere para moverla.` });
    if (p.categoria !== e.categoria)
      return setAviso({ tipo: "error", texto: e.categoria === "PRACTICAS" ? "Los equipos de prácticas solo se ubican en el área de prácticas." : "El área de prácticas es exclusiva de los equipos de prácticas." });
    const origen = asig.get(estId) ?? null;
    if (origen === posId) return setSel(null);
    const otroId = ocupante.get(posId);
    const nueva = new Map(asig);
    if (otroId) {
      const otro = porId.get(otroId)!;
      if (otro.enUso) return setAviso({ tipo: "error", texto: `${rotulo(otro)} está en uso: no se puede intercambiar ahora.` });
      if (origen) {
        const po = posPorId.get(origen);
        if (po && po.categoria !== otro.categoria) return setAviso({ tipo: "error", texto: "No se puede intercambiar entre áreas distintas." });
      }
      nueva.set(otroId, origen); // si el origen era «sin ubicación», el otro queda sin ubicación
      nueva.set(estId, posId);
      aplicar(nueva, origen ? `Intercambiadas ${rotulo(e)} y ${rotulo(otro)}.` : `${rotulo(e)} ocupa ${p.codigo}; ${rotulo(otro)} pasa a «sin ubicación».`);
    } else {
      nueva.set(estId, posId);
      aplicar(nueva, `${rotulo(e)} → posición ${p.codigo}.`);
    }
    setSel(null);
  }

  function retirar(estId: string) {
    const e = porId.get(estId);
    if (!e || !asig.get(estId)) return;
    if (e.enUso) return setAviso({ tipo: "error", texto: `${rotulo(e)} está en uso: no se puede retirar del mapa ahora.` });
    const nueva = new Map(asig);
    nueva.set(estId, null);
    aplicar(nueva, `${rotulo(e)} se retiró temporalmente del mapa.`);
    setSel(null);
  }

  function tocarEquipo(estId: string) {
    if (sel && sel !== estId) {
      const destino = asig.get(estId);
      if (destino) return mover(sel, destino);
    }
    const e = porId.get(estId);
    if (e?.enUso) return setAviso({ tipo: "error", texto: `${rotulo(e)} está en uso y no se puede mover.` });
    setSel((s) => (s === estId ? null : estId));
    setAviso(null);
  }

  function tocarPosicion(posId: string) {
    if (sel) mover(sel, posId);
    else setAviso({ tipo: "info", texto: "Primero toca una computadora y luego la posición de destino." });
  }

  function deshacer() {
    const prev = historial.at(-1);
    if (!prev) return;
    setHistorial((h) => h.slice(0, -1));
    setAsig(prev);
    setSel(null);
    setAviso({ tipo: "info", texto: "Se deshizo el último cambio." });
  }

  function reiniciar() {
    setHistorial([]);
    setAsig(inicial);
    setSel(null);
    setAviso({ tipo: "info", texto: "Se descartaron todos los cambios sin guardar." });
  }

  function guardar() {
    if (!cambios.length) return;
    iniciar(async () => {
      const r = await guardarDistribucion({ version, cambios: cambios.map((e) => ({ estacionId: e.id, posicionId: asig.get(e.id) ?? null })) });
      if (r.ok) {
        setHistorial([]);
        setAviso({ tipo: "ok", texto: r.mensaje ?? "Distribución guardada." });
        router.push("/laboratorio?guardado=1");
        router.refresh();
      } else setAviso({ tipo: "error", texto: r.error ?? "No se pudo guardar.", conflicto: r.conflicto });
    });
  }

  // ----- Arrastrar y soltar (mouse, lápiz o dedo) -----
  function aSvg(clientX: number, clientY: number) {
    const svg = contenedor.current?.querySelector("svg");
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function posicionEn(x: number, y: number) {
    const { ancho, alto } = MAPA.estacion;
    return posiciones.find((p) => x >= p.x - 4 && x <= p.x + ancho + 4 && y >= p.y - 4 && y <= p.y + alto + 4);
  }
  function alPresionar(ev: React.PointerEvent, estId: string) {
    if (ev.button !== 0) return;
    inicioPuntero.current = { x: ev.clientX, y: ev.clientY };
    const p = aSvg(ev.clientX, ev.clientY);
    if (p) setArrastre({ id: estId, x: p.x, y: p.y, activo: false });
    (ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
  }
  function alMover(ev: React.PointerEvent) {
    if (!arrastre || !inicioPuntero.current) return;
    const d = Math.hypot(ev.clientX - inicioPuntero.current.x, ev.clientY - inicioPuntero.current.y);
    const p = aSvg(ev.clientX, ev.clientY);
    if (!p) return;
    if (arrastre.activo || d > UMBRAL_ARRASTRE) {
      if (!arrastre.activo && porId.get(arrastre.id)?.enUso) {
        setArrastre(null);
        return setAviso({ tipo: "error", texto: "Esa computadora está en uso y no se puede mover." });
      }
      setArrastre({ ...arrastre, x: p.x, y: p.y, activo: true });
    }
  }
  function alSoltar(ev: React.PointerEvent) {
    const a = arrastre;
    setArrastre(null);
    inicioPuntero.current = null;
    if (!a) return;
    if (!a.activo) return tocarEquipo(a.id); // fue un toque, no un arrastre
    const p = aSvg(ev.clientX, ev.clientY);
    const destino = p && posicionEn(p.x, p.y);
    if (destino) mover(a.id, destino.id);
  }

  const resaltadas = new Set(seleccionado ? posiciones.filter((p) => p.categoria === seleccionado.categoria).map((p) => p.id) : []);
  const destinoArrastre = arrastre?.activo ? posicionEn(arrastre.x, arrastre.y)?.id : undefined;
  const { ancho, alto } = MAPA.estacion;

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="tarjeta p-3 sm:p-4">
        <p className="mb-2 flex items-center justify-center gap-1.5 text-center text-[12px] text-tenue">
          <Hand className="size-3.5" aria-hidden /> Toca una computadora y luego su destino, o arrástrala.
        </p>
        <div ref={contenedor} className={sel || arrastre?.activo ? "touch-none" : "touch-manipulation"} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={() => setArrastre(null)}>
          <PlanoBase etiqueta="Editor de la distribución del laboratorio">
            {posiciones.map((p) => {
              const ocupada = ocupante.has(p.id);
              if (ocupada) return null;
              return (
                <g
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Posición ${p.codigo} vacía`}
                  className="cursor-pointer outline-none"
                  onClick={() => tocarPosicion(p.id)}
                  onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), tocarPosicion(p.id))}
                >
                  <PosicionVacia x={p.x} y={p.y} codigo={p.codigo} resaltada={resaltadas.has(p.id) || destinoArrastre === p.id} />
                </g>
              );
            })}
            {posiciones.map((p) => {
              const estId = ocupante.get(p.id);
              const e = estId ? porId.get(estId) : undefined;
              if (!e) return null;
              const esSel = sel === e.id;
              const movido = (inicial.get(e.id) ?? null) !== p.id;
              const fuera = q && !coincide(e);
              const arrastrando = arrastre?.activo && arrastre.id === e.id;
              const destino = destinoArrastre === p.id || (sel && !esSel && resaltadas.has(p.id));
              return (
                <g
                  key={e.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={esSel}
                  aria-label={`${rotulo(e)} en posición ${p.codigo}${e.enUso ? ", en uso" : ""}`}
                  onPointerDown={(ev) => alPresionar(ev, e.id)}
                  onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), tocarEquipo(e.id))}
                  className={`${e.enUso ? "cursor-not-allowed" : "cursor-grab"} outline-none [&:focus-visible>rect]:stroke-[#142B49]`}
                  opacity={fuera ? 0.3 : arrastrando ? 0.35 : 1}
                >
                  <rect x={p.x} y={p.y} width={ancho} height={alto} rx="7" fill={esSel ? "#E7F0FB" : e.enUso ? "#FBEEEE" : movido ? "#FFF6D9" : "#EEF2F7"} stroke={esSel ? "#3E6DAE" : destino ? "#2F6B45" : movido ? "#D4AF37" : "#9FB0C6"} strokeWidth={esSel || destino ? 2.5 : 1.5} />
                  <text x={p.x + ancho / 2} y={p.y + 13.5} textAnchor="middle" fontSize={e.numero.length > 3 ? 10 : 12} fontWeight="650" fill="#142B49">{e.numero}</text>
                  <text x={p.x + ancho / 2} y={p.y + 25} textAnchor="middle" fontSize="8" fill="#5B6B80">{e.enUso ? "En uso" : `Pos. ${p.codigo}`}</text>
                </g>
              );
            })}
            {arrastre?.activo && porId.get(arrastre.id) && (
              <g pointerEvents="none">
                <rect x={arrastre.x - ancho / 2} y={arrastre.y - alto / 2} width={ancho} height={alto} rx="7" fill="#E7F0FB" stroke="#3E6DAE" strokeWidth="2" opacity="0.9" />
                <text x={arrastre.x} y={arrastre.y + 4} textAnchor="middle" fontSize="11" fontWeight="650" fill="#142B49">{porId.get(arrastre.id)!.numero}</text>
              </g>
            )}
          </PlanoBase>
        </div>
        <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-[11.5px] text-tenue" aria-label="Leyenda del editor">
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded border-2 border-[#3E6DAE] bg-[#E7F0FB]" />Seleccionada</li>
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded border border-[#D4AF37] bg-[#FFF6D9]" />Movida (sin guardar)</li>
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded border border-dashed border-[#2F6B45] bg-[#EAF3EC]" />Destino posible</li>
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded bg-[#FBEEEE]" />En uso (bloqueada)</li>
        </ul>
      </div>

      <div className="flex flex-col gap-4">
        <section className="tarjeta p-5" aria-label="Acciones de la edición">
          <h2 className="text-[15px] font-semibold">Editar distribución</h2>
          <p className="mt-0.5 text-xs text-tenue">
            {cambios.length ? `${cambios.length} computadora(s) con cambios sin guardar.` : "Sin cambios todavía."}
          </p>
          {seleccionado && (
            <div className="mt-3 rounded-xl border border-[#3E6DAE]/40 bg-[#E7F0FB] p-3 text-sm">
              <p className="font-medium text-[#142B49]">{rotulo(seleccionado)} seleccionada</p>
              <p className="text-xs text-tenue">Toca una posición vacía para moverla o otra computadora para intercambiarlas.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {asig.get(seleccionado.id) && (
                  <button className="boton-secundario !px-2.5 !py-1.5 text-xs" onClick={() => retirar(seleccionado.id)}>
                    <MapPinOff className="size-3.5" aria-hidden /> Retirar del mapa
                  </button>
                )}
                <button className="boton-secundario !px-2.5 !py-1.5 text-xs" onClick={() => setSel(null)}>
                  <X className="size-3.5" aria-hidden /> Cancelar selección
                </button>
              </div>
            </div>
          )}
          {aviso && (
            <p role={aviso.tipo === "error" ? "alert" : "status"} className={`mt-3 rounded-lg px-3 py-2 text-xs ${aviso.tipo === "error" ? "bg-[#FBEEEE] text-[#8C3B3B]" : aviso.tipo === "ok" ? "bg-[#E9F6EE] text-[#2F6B45]" : "bg-fondo text-tenue"}`}>
              {aviso.texto}
              {aviso.conflicto && (
                <button className="ml-2 font-semibold underline" onClick={() => router.refresh()}>Recargar</button>
              )}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="boton-secundario justify-center" onClick={deshacer} disabled={!historial.length || guardando}>
              <Undo2 className="size-4" aria-hidden /> Deshacer
            </button>
            <button className="boton-secundario justify-center" onClick={reiniciar} disabled={!cambios.length || guardando}>
              <RotateCcw className="size-4" aria-hidden /> Descartar
            </button>
            <Link
              href="/laboratorio"
              className="boton-secundario justify-center"
              onClick={(ev) => {
                if (cambios.length && !confirm("Hay cambios sin guardar. ¿Salir sin guardarlos?")) ev.preventDefault();
              }}
            >
              <X className="size-4" aria-hidden /> Cancelar
            </Link>
            <button className="boton-primario justify-center" onClick={guardar} disabled={!cambios.length || guardando}>
              {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} Guardar
            </button>
          </div>
        </section>

        <section className="tarjeta p-5" aria-label="Computadoras sin ubicación asignada">
          <h2 className="mb-2 text-[15px] font-semibold">Computadoras sin ubicación asignada</h2>
          <label className="relative mb-3 block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-sutil" aria-hidden />
            <input
              type="search"
              className="campo !pl-8 text-sm"
              placeholder="Buscar por caja o código"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar computadora por número de caja o código"
            />
          </label>
          {sinUbicar.length === 0 ? (
            <p className="text-xs text-tenue">Todas las computadoras están ubicadas.</p>
          ) : (
            <ul className="flex max-h-72 flex-wrap gap-1.5 overflow-y-auto">
              {sinUbicar.filter(coincide).map((e) => (
                <li key={e.id}>
                  <button
                    className={`rounded-lg border px-2 py-1 text-xs font-medium ${sel === e.id ? "border-[#3E6DAE] bg-[#E7F0FB] text-[#142B49]" : "border-borde bg-white hover:border-institucional"}`}
                    aria-pressed={sel === e.id}
                    onClick={() => {
                      setSel((s) => (s === e.id ? null : e.id));
                      setAviso(null);
                    }}
                    title={e.codigoPatrimonial ?? e.codigo}
                  >
                    {rotulo(e)}
                    {e.esSintetica && <span className="ml-1 text-[10px] text-sutil">demo</span>}
                  </button>
                </li>
              ))}
              {sinUbicar.filter(coincide).length === 0 && <li className="text-xs text-tenue">Ninguna coincide con la búsqueda.</li>}
            </ul>
          )}
          <p className="mt-3 flex items-start gap-1.5 text-[11px] text-sutil">
            <ArrowLeftRight className="mt-0.5 size-3 shrink-0" aria-hidden /> Si colocas una computadora sobre otra, intercambian su lugar. Los equipos de prácticas solo van en el área de prácticas.
          </p>
        </section>
      </div>

      {/* Barra fija para teléfonos: guardar sin desplazarse hasta el panel. Se monta en <body>
          porque la animación de entrada (transform) rompería position: fixed. Solo aparece tras
          una interacción, así que nunca se renderiza en el servidor. */}
      {(cambios.length > 0 || seleccionado || aviso?.tipo === "error") && createPortal(
        <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-2 rounded-2xl border border-borde bg-white/95 p-2 shadow-lg backdrop-blur md:hidden" role="region" aria-label="Acciones rápidas de la edición">
          <p className={`min-w-0 flex-1 px-1 text-xs ${aviso?.tipo === "error" ? "line-clamp-3 text-[#8C3B3B]" : "truncate text-tenue"}`} aria-live="polite">
            {aviso?.tipo === "error" ? aviso.texto : seleccionado ? `${rotulo(seleccionado)}: toca el destino` : `${cambios.length} cambio(s) sin guardar`}
          </p>
          {seleccionado && asig.get(seleccionado.id) ? (
            <button className="boton-secundario !px-2.5 !py-2 text-xs" onClick={() => retirar(seleccionado.id)} aria-label="Retirar del mapa">
              <MapPinOff className="size-4" aria-hidden />
            </button>
          ) : null}
          <button className="boton-secundario !px-2.5 !py-2" onClick={deshacer} disabled={!historial.length || guardando} aria-label="Deshacer">
            <Undo2 className="size-4" aria-hidden />
          </button>
          <button className="boton-primario !px-3 !py-2 text-sm" onClick={guardar} disabled={!cambios.length || guardando}>
            {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} Guardar
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}
