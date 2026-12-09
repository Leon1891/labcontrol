import type { ReactNode } from "react";
import { ESTADO_VISUAL, type EstadoVisual } from "@/lib/estado";

export function Encabezado({ titulo, descripcion, acciones }: { titulo: string; descripcion?: string; acciones?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="titulo-seccion">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-tenue">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

/** Chip de estado: color + símbolo + texto (no depende solo del color). */
export function ChipEstado({ estado, pequeno = false }: { estado: EstadoVisual; pequeno?: boolean }) {
  const e = ESTADO_VISUAL[estado];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium ${e.chip} ${pequeno ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"}`}>
      <span aria-hidden className={`size-1.5 rounded-full ${e.punto}`} />
      {e.etiqueta}
    </span>
  );
}

export function Insignia({ children, tono = "neutro" }: { children: ReactNode; tono?: "neutro" | "auto" | "manual" | "dorado" | "aviso" }) {
  const estilos = {
    neutro: "bg-niebla text-tenue",
    auto: "bg-seleccion-fondo text-institucional",
    manual: "bg-dorado-suave text-[#7a6114]",
    dorado: "bg-dorado-suave text-[#7a6114]",
    aviso: "bg-falla-fondo text-falla-tinta",
  } as const;
  return <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${estilos[tono]}`}>{children}</span>;
}

export function Vacio({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <div className="rounded-[var(--radius-suave)] border border-dashed border-borde px-6 py-10 text-center">
      <p className="text-sm font-medium text-tinta">{titulo}</p>
      {texto && <p className="mt-1 text-xs text-sutil">{texto}</p>}
    </div>
  );
}

export function Aviso({ tipo, children }: { tipo: "ok" | "error" | "info"; children: ReactNode }) {
  const c = {
    ok: "bg-disponible-fondo text-disponible-tinta",
    error: "bg-ocupada-fondo text-ocupada-tinta",
    info: "bg-seleccion-fondo text-institucional",
  }[tipo];
  return (
    <p role={tipo === "error" ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${c}`}>
      {children}
    </p>
  );
}

export function Dato({ etiqueta, valor, origen }: { etiqueta: string; valor: ReactNode; origen?: "auto" | "manual" }) {
  return (
    <div className="min-w-0">
      <dt className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-sutil">
        {etiqueta}
        {origen === "auto" && <Insignia tono="auto">Automático</Insignia>}
        {origen === "manual" && <Insignia tono="manual">Manual</Insignia>}
      </dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-tinta">{valor}</dd>
    </div>
  );
}

/**
 * Estado de REGISTRO de un componente (inventario), distinto del estado operativo:
 *  - «Pendiente de registrar»: no tiene código individual.
 *  - «Pendiente de verificación»: tiene código, pero falta confirmarlo físicamente.
 */
export function EstadoRegistro({ pendiente, porVerificar, confirmado = false }: { pendiente: boolean; porVerificar: boolean; confirmado?: boolean }) {
  if (pendiente) return <Insignia tono="aviso">Pendiente de registrar</Insignia>;
  if (porVerificar) return <Insignia tono="dorado">Pendiente de verificación</Insignia>;
  return confirmado ? <Insignia tono="auto">Registrado</Insignia> : null;
}

/** Código visible de un componente: patrimonial, serie o el texto del estado pendiente (nunca se guarda como código). */
export function CodigoComponente({ codigoPatrimonial, numeroSerie, numeroParte }: { codigoPatrimonial: string | null; numeroSerie: string | null; numeroParte?: string | null }) {
  const partes = [codigoPatrimonial, numeroSerie && `S/N ${numeroSerie}`, numeroParte && `P/N ${numeroParte}`].filter(Boolean);
  return partes.length ? <span className="font-mono">{partes.join(" · ")}</span> : <span className="italic text-falla-tinta">Pendiente de registrar</span>;
}
