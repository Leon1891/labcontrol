import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * QR del laboratorio para estudiantes (ACC-03 y ACC-04).
 *
 * El QR solo ABRE el flujo /registro: no autentica. El estudiante siempre verifica su
 * correo con un código de un solo uso.
 *
 * ACC-04: el token cambia en cada ventana de tiempo (QR_VENTANA_SEGUNDOS) y se firma con
 * HMAC(QR_SECRETO, ventana). Se acepta también la ventana anterior, para quien escaneó
 * justo antes del cambio. Una foto del QR deja de servir tras, como máximo, dos ventanas.
 */
export const VENTANA_QR_PREDETERMINADA_S = 60;

export function ventanaDe(ahoraMs: number, segundos: number): number {
  return Math.floor(ahoraMs / 1000 / segundos);
}

export function tokenVentana(secreto: string, ventana: number): string {
  return createHmac("sha256", secreto).update(`labcontrol:registro:v2:${ventana}`).digest("base64url").slice(0, 32);
}

/** Token vigente en este momento (el que muestra la pantalla /qr/pantalla). */
export function tokenRegistro(secreto: string, ahoraMs: number, segundos: number): string {
  return tokenVentana(secreto, ventanaDe(ahoraMs, segundos));
}

/** Segundos que faltan para que cambie el QR. */
export function segundosRestantes(ahoraMs: number, segundos: number): number {
  return segundos - Math.floor(ahoraMs / 1000) % segundos;
}

/** Comparación en tiempo constante para no filtrar información por la duración. */
function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Válido si corresponde a la ventana actual o a la anterior. Manipulado o vencido → false. */
export function esTokenRegistroValido(q: string, secreto: string, ahoraMs: number, segundos: number): boolean {
  if (!q) return false;
  const v = ventanaDe(ahoraMs, segundos);
  return iguales(q, tokenVentana(secreto, v)) || iguales(q, tokenVentana(secreto, v - 1));
}

/** Con el reloj del servidor: token vigente y segundos que le quedan. */
export function qrVigente(secreto: string, segundos: number): { token: string; restantes: number } {
  const ahora = Date.now();
  return { token: tokenRegistro(secreto, ahora, segundos), restantes: segundosRestantes(ahora, segundos) };
}

/** Con el reloj del servidor: ¿el token del enlace sigue vigente? */
export function esTokenRegistroVigente(q: string, secreto: string, segundos: number): boolean {
  return esTokenRegistroValido(q, secreto, Date.now(), segundos);
}

/* ---------- Restricción opcional por red (LAB_REDES_PERMITIDAS) ---------- */

const PATRON_CIDR = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/;

function ipv4ANumero(ip: string): number | null {
  const limpia = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  const partes = limpia.split(".");
  if (partes.length !== 4) return null;
  let n = 0;
  for (const p of partes) {
    if (!/^\d{1,3}$/.test(p) || Number(p) > 255) return null;
    n = n * 256 + Number(p);
  }
  return n;
}

/** Red IPv4 en notación CIDR, por ejemplo 10.20.0.0/16. */
export function esCidrValido(cidr: string): boolean {
  const m = PATRON_CIDR.exec(cidr);
  return Boolean(m) && ipv4ANumero(cidr.split("/")[0]) !== null && Number(m![5]) <= 32;
}

export function ipEnRed(ip: string, cidr: string): boolean {
  if (!esCidrValido(cidr)) return false;
  const [base, bits] = cidr.split("/");
  const a = ipv4ANumero(ip);
  const b = ipv4ANumero(base);
  if (a === null || b === null) return false;
  const tamano = 2 ** (32 - Number(bits));
  return Math.floor(a / tamano) === Math.floor(b / tamano);
}

/** Sin redes configuradas no se restringe (la red puede no ser fiable: ver SEGURIDAD.md). */
export function ipPermitida(ip: string, redes: readonly string[]): boolean {
  return redes.length === 0 || redes.some((r) => ipEnRed(ip, r));
}