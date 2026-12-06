import type { EstadoEstacion, TipoComponente } from "@/generated/prisma/enums";

export type EstadoVisual = "disponible" | "ocupada" | "falla" | "mantenimiento" | "fuera_servicio";

/**
 * Estado que se muestra al usuario. Prioridad: fuera de servicio (BAJA) > mantenimiento > falla > ocupada > disponible.
 * La ocupación se deriva de las sesiones de uso abiertas; la falla, del estado
 * administrativo o de incidencias abiertas.
 */
export function estadoVisual(estado: EstadoEstacion, ocupada: boolean, fallasAbiertas: number): EstadoVisual {
  if (estado === "BAJA") return "fuera_servicio";
  if (estado === "MANTENIMIENTO") return "mantenimiento";
  if (estado === "FALLA" || fallasAbiertas > 0) return "falla";
  if (ocupada) return "ocupada";
  return "disponible";
}

export const ESTADO_VISUAL: Record<EstadoVisual, { etiqueta: string; punto: string; chip: string; simbolo: string }> = {
  disponible: { etiqueta: "Disponible", punto: "bg-disponible", chip: "bg-disponible-fondo text-disponible-tinta", simbolo: "✓" },
  ocupada: { etiqueta: "Ocupada", punto: "bg-ocupada", chip: "bg-ocupada-fondo text-ocupada-tinta", simbolo: "●" },
  falla: { etiqueta: "Con falla", punto: "bg-falla", chip: "bg-falla-fondo text-falla-tinta", simbolo: "!" },
  mantenimiento: { etiqueta: "Mantenimiento", punto: "bg-mantenimiento", chip: "bg-mantenimiento-fondo text-mantenimiento-tinta", simbolo: "⚙" },
    fuera_servicio: { etiqueta: "Fuera de servicio", punto: "bg-mantenimiento-tinta", chip: "bg-mantenimiento-fondo text-mantenimiento-tinta", simbolo: "✕" },
};

export const ESTADO_ADMIN: Record<EstadoEstacion, string> = {
  OPERATIVA: "Operativa",
  FALLA: "Con falla",
  MANTENIMIENTO: "En mantenimiento",
  BAJA: "De baja",
};

export const TIPO_COMPONENTE: Record<TipoComponente, string> = {
  CPU: "CPU / gabinete",
  MONITOR: "Monitor",
  TECLADO: "Teclado",
  MOUSE: "Mouse",
  CABLE_ALIMENTACION: "Cable de alimentación",
  CABLE_ADICIONAL: "Cable adicional",
  ACCESORIO: "Accesorio",
  OTRO: "Otro",
};
