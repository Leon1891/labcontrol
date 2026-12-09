/**
 * Marcadores que NO son códigos reales («Pendiente», «Sin código», «N/A», «---», «???»…).
 * Un código ausente se deja vacío y la interfaz lo muestra como «Pendiente de registrar»;
 * la base de datos aplica la misma regla con los CHECK componentes_codigos_reales y
 * estaciones_codigo_real.
 */
export const MARCADOR_PENDIENTE = /(pendiente|sin c[oó]digo|por (registrar|verificar)|^n\/?a$|^-+$|^x+$|^\?+$)/i;

export const MENSAJE_MARCADOR =
  "Deja el campo vacío si aún no tienes el código: el sistema lo mostrará como «Pendiente de registrar».";

/** true si el valor está vacío o es un código real (no un marcador). */
export const sinMarcador = (v: string | null): boolean => v === null || !MARCADOR_PENDIENTE.test(v);
