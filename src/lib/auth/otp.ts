import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../env";

export const OTP_DIGITOS = 6;
export const OTP_VIGENCIA_MS = 5 * 60 * 1000;
export const OTP_MAX_INTENTOS = 5;
export const OTP_REENVIO_MIN_MS = 60 * 1000;
export const OTP_MAX_POR_VENTANA = 5;
export const OTP_VENTANA_MS = 15 * 60 * 1000;

export function generarCodigo(): string {
  return randomInt(0, 10 ** OTP_DIGITOS).toString().padStart(OTP_DIGITOS, "0");
}

/** HMAC-SHA256 ligado al identificador del código: el código nunca se guarda en claro. */
export function hmacCodigo(idCodigo: string, codigo: string): string {
  return createHmac("sha256", env().OTP_HMAC_SECRET).update(`${idCodigo}:${codigo}`).digest("hex");
}

export function codigoCoincide(idCodigo: string, codigo: string, hmacGuardado: string): boolean {
  const a = Buffer.from(hmacCodigo(idCodigo, codigo), "hex");
  const b = Buffer.from(hmacGuardado, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
