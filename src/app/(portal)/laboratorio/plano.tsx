import type { ReactNode } from "react";
import { MAPA } from "@/lib/mapa";

/** Plano base del laboratorio (contorno en L, VPS, puerta y área de prácticas). */
export function PlanoBase({ children, etiqueta }: { children: ReactNode; etiqueta: string }) {
  const p = MAPA.practicas;
  return (
    <svg viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`} className="mx-auto block h-auto w-full max-w-[440px] select-none" role="group" aria-label={etiqueta}>
      <polygon points={MAPA.contorno} fill="#FFFFFF" stroke="#C9D3E0" strokeWidth="3" strokeLinejoin="round" />
      <text x="291" y="390" textAnchor="middle" fontSize="11" letterSpacing="1" fill="#A7B2C1" transform="rotate(-90 291 390)">ÁREA DE CIRCULACIÓN</text>
      <g aria-label="Servidor VPS">
        <rect x={MAPA.vps.x} y={MAPA.vps.y} width={MAPA.vps.ancho} height={MAPA.vps.alto} rx="8" fill="#142B49" />
        <text x={MAPA.vps.x + MAPA.vps.ancho / 2} y={MAPA.vps.y + MAPA.vps.alto / 2 + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill="#FFFFFF">VPS</text>
      </g>
      {/* Área independiente de equipos de prácticas */}
      <g aria-label="Área de equipos de prácticas">
        <rect x={p.x} y={p.y} width={p.ancho} height={p.alto} rx="10" fill="#FBF7EA" stroke="#E5D08E" strokeDasharray="5 4" />
        <text x={p.x + 8} y={p.y + 14} fontSize="9.5" fontWeight="600" letterSpacing=".6" fill="#8A6D12">ÁREA DE PRÁCTICAS</text>
      </g>
      <line x1={MAPA.puerta.x1} y1={MAPA.puerta.y} x2={MAPA.puerta.x2} y2={MAPA.puerta.y} stroke="#FFFFFF" strokeWidth="6" />
      <path d={`M ${MAPA.puerta.x1} ${MAPA.puerta.y} A ${MAPA.puerta.x2 - MAPA.puerta.x1} ${MAPA.puerta.x2 - MAPA.puerta.x1} 0 0 1 ${MAPA.puerta.x2} ${MAPA.puerta.y - (MAPA.puerta.x2 - MAPA.puerta.x1)}`} fill="none" stroke="#D4AF37" strokeWidth="1.5" strokeDasharray="4 3" />
      <text x={(MAPA.puerta.x1 + MAPA.puerta.x2) / 2} y={MAPA.puerta.y - 8} textAnchor="middle" fontSize="10" fill="#8A97A8">Puerta</text>
      {children}
    </svg>
  );
}

/** Posición vacía del plano (contorno punteado con su código). */
export function PosicionVacia({ x, y, codigo, resaltada = false }: { x: number; y: number; codigo: string; resaltada?: boolean }) {
  const { ancho, alto } = MAPA.estacion;
  return (
    <g aria-hidden={!resaltada}>
      <rect x={x} y={y} width={ancho} height={alto} rx="7" fill={resaltada ? "#EAF3EC" : "#FAFBFC"} stroke={resaltada ? "#2F6B45" : "#CBD3DE"} strokeWidth={resaltada ? 2 : 1} strokeDasharray="3 3" />
      <text x={x + ancho / 2} y={y + alto / 2 + 3.5} textAnchor="middle" fontSize="9" fill={resaltada ? "#2F6B45" : "#A7B2C1"}>{codigo}</text>
    </g>
  );
}
