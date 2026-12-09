import { SignJWT, jwtVerify } from "jose";

// Compatible con el runtime de proxy (sin dependencias de Node).
export const COOKIE_ACCESO = "lc_acceso";
export const COOKIE_SESION = "lc_sesion";
export const DURACION_ACCESO_S = 15 * 60; // JWT de corta duración
export const DURACION_SESION_S = 12 * 60 * 60; // sesión revocable para renovación

const EMISOR = "labcontrol";

type TipoToken = "acceso" | "renovacion";
export type CargaToken = { sub: string; sid: string; typ: TipoToken };

function clave() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET no configurado");
  return new TextEncoder().encode(s);
}

export async function firmarToken(carga: CargaToken, duracionS: number) {
  return new SignJWT({ sid: carga.sid, typ: carga.typ })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(carga.sub)
    .setIssuer(EMISOR)
    .setAudience(`${EMISOR}:${carga.typ}`)
    .setIssuedAt()
    .setExpirationTime(`${duracionS}s`)
    .sign(clave());
}

export async function verificarToken(token: string, typ: TipoToken): Promise<CargaToken | null> {
  try {
    const { payload } = await jwtVerify(token, clave(), {
      issuer: EMISOR,
      audience: `${EMISOR}:${typ}`,
      algorithms: ["HS256"],
    });
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string" || payload.typ !== typ) return null;
    return { sub: payload.sub, sid: payload.sid, typ };
  } catch {
    return null;
  }
}

/**
 * Marca Secure de las cookies de sesión. Por defecto se activa en producción (HTTPS en el VPS).
 * COOKIE_SEGURA=false solo para el modo local por HTTP en la red del laboratorio (acceso por QR
 * desde un teléfono a http://IP-local:3000), donde los navegadores rechazarían una cookie Secure.
 */
export function cookieSegura(): boolean {
  const v = process.env.COOKIE_SEGURA?.trim().toLowerCase();
  if (v === "true") return true;
  if (v === "false") return false;
  return process.env.NODE_ENV === "production";
}

export function opcionesCookie(maxAge: number) {
  return {
    httpOnly: true,
    secure: cookieSegura(),
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
