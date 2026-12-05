/**
 * IP del cliente para los límites de solicitudes y la restricción por red (ACC-11).
 *
 * - Sin proxy de confianza (CONFIAR_PROXY=false, desarrollo): las cabeceras las controla el
 *   cliente, así que NO se usan. Todas las solicitudes comparten la clave "directa": falsificar
 *   X-Forwarded-For no permite evadir el límite.
 * - Detrás de Nginx (CONFIAR_PROXY=true): Nginx sobrescribe X-Forwarded-For con $remote_addr
 *   (docs/DESPLIEGUE_VPS.md). Se toma el ÚLTIMO valor, el que agregó el proxy.
 *   X-Real-IP no se usa: Nginx no la sobrescribe y el cliente podría falsificarla.
 */
export function ipDesdeCabeceras(h: { get(nombre: string): string | null }, confiarProxy: boolean): string {
  if (!confiarProxy) return "directa";
  const ultima = (h.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .pop();
  return (ultima ?? "desconocida").slice(0, 64);
}