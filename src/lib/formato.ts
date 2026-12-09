/** Las fechas se almacenan en UTC y se presentan en la zona horaria de Honduras. */
export const ZONA_HORARIA = "America/Tegucigalpa";

const fmtFechaHora = new Intl.DateTimeFormat("es-HN", {
  timeZone: ZONA_HORARIA,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const fmtFecha = new Intl.DateTimeFormat("es-HN", { timeZone: ZONA_HORARIA, day: "2-digit", month: "short", year: "numeric" });
const fmtHora = new Intl.DateTimeFormat("es-HN", { timeZone: ZONA_HORARIA, hour: "2-digit", minute: "2-digit" });

export const fechaHora = (d: Date | string) => fmtFechaHora.format(new Date(d));
export const fecha = (d: Date | string) => fmtFecha.format(new Date(d));
export const hora = (d: Date | string) => fmtHora.format(new Date(d));

export function relativo(d: Date | string): string {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "hace un momento";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return fecha(d);
}

/** Capacidad en GB (base 1024), o "No disponible". */
export function capacidad(bytes: bigint | number | null | undefined): string {
  if (bytes === null || bytes === undefined) return "No disponible";
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "No disponible";
  const gb = n / 1024 ** 3;
  if (gb >= 1000) return `${(gb / 1024).toFixed(1)} TB`;
  return `${gb >= 100 ? Math.round(gb) : gb.toFixed(1)} GB`;
}

/** Oculta identificadores sensibles (números de serie) dejando solo los últimos 4 caracteres. */
export function enmascarar(valor: string | null | undefined): string {
  if (!valor) return "No disponible";
  const v = valor.trim();
  if (v.length <= 4) return "••••";
  return `••••${v.slice(-4)}`;
}

export const texto = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === "" ? "No disponible" : String(v);

/** Duración legible: 45 min, 1 h 05 min. Valores negativos se tratan como 0. */
export function duracion(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60000));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min`;
}

/** Duración desde `desde` hasta `hasta` (o hasta ahora, si sigue abierta). */
export function duracionEntre(desde: Date | string, hasta?: Date | string | null): string {
  return duracion((hasta ? new Date(hasta).getTime() : Date.now()) - new Date(desde).getTime());
}