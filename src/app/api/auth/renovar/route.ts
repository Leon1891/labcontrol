import { NextResponse, type NextRequest } from "next/server";
import { conContexto } from "@/lib/db";
import {
  COOKIE_ACCESO,
  COOKIE_SESION,
  DURACION_ACCESO_S,
  firmarToken,
  opcionesCookie,
  verificarToken,
} from "@/lib/auth/jwt";

/** Ruta interna segura para el parámetro "siguiente" (evita redirecciones abiertas). */
function destinoSeguro(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
}

/**
 * Renueva el JWT de acceso si la sesión revocable sigue vigente en PostgreSQL
 * y el usuario continúa autorizado.
 */
export async function GET(req: NextRequest) {
  const siguiente = destinoSeguro(req.nextUrl.searchParams.get("siguiente"));
  const token = req.cookies.get(COOKIE_SESION)?.value;
  const carga = token ? await verificarToken(token, "renovacion") : null;

  const valida = carga
    ? await conContexto({ usuarioId: carga.sub }, (tx) =>
        tx.sesionAuth.findFirst({
          where: { id: carga.sid, usuarioId: carga.sub, revocadaEn: null, expiraEn: { gt: new Date() }, usuario: { activo: true } },
          select: { id: true },
        }),
      )
    : null;

  if (!carga || !valida) {
    const r = NextResponse.redirect(new URL("/acceso", req.url));
    r.cookies.delete(COOKIE_ACCESO);
    r.cookies.delete(COOKIE_SESION);
    return r;
  }
      // Los estudiantes vuelven a su flujo público (/registro); el personal, al acceso docente.
    const r = NextResponse.redirect(new URL(siguiente.startsWith("/registro") ? siguiente : "/acceso", req.url));
  r.cookies.set(COOKIE_ACCESO, await firmarToken({ sub: carga.sub, sid: carga.sid, typ: "acceso" }, DURACION_ACCESO_S), opcionesCookie(DURACION_ACCESO_S));
  return r;
}
