import "server-only";

/**
 * Limitador de solicitudes en memoria por clave (IP). Suficiente para una sola
 * instancia en el VPS del laboratorio. Los límites por correo se calculan en la
 * base de datos (tabla codigos_otp).
 */
const registros = new Map<string, number[]>();

export function permitirSolicitud(clave: string, maximo: number, ventanaMs: number): boolean {
  const ahora = Date.now();
  const previos = (registros.get(clave) ?? []).filter((t) => ahora - t < ventanaMs);
  if (previos.length >= maximo) {
    registros.set(clave, previos);
    return false;
  }
  previos.push(ahora);
  registros.set(clave, previos);
  if (registros.size > 5000) {
    for (const [k, v] of registros) if (v.every((t) => ahora - t >= ventanaMs)) registros.delete(k);
  }
  return true;
}
