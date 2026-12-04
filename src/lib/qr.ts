import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Token del código QR del laboratorio (ACC-03).
 * El QR solo ABRE el flujo /registro: no autentica. Para tener sesión, el estudiante
 * siempre debe verificar su correo institucional con un código de un solo uso.
 * Versión 1: token fijo firmado con QR_SECRETO (sirve para el QR impreso).
 * ACC-04 lo convierte en un token rotativo por ventanas de tiempo.
 */
export function tokenRegistro(secreto: string): string {
  return createHmac("sha256", secreto).update("labcontrol:registro:v1").digest("base64url").slice(0, 32);
}

/** Comparación en tiempo constante para no filtrar información por la duración. */
export function esTokenRegistroValido(q: string, secreto: string): boolean {
  const esperado = Buffer.from(tokenRegistro(secreto));
  const dado = Buffer.from(q);
  return dado.length === esperado.length && timingSafeEqual(dado, esperado);
}