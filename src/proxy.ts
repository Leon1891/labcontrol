import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ACCESO, COOKIE_SESION, verificarToken } from "@/lib/auth/jwt";

/**
 * Verificación optimista: redirige a /acceso o a la renovación si el JWT falta o venció.
 * La autorización real (sesión vigente, usuario activo, rol) se valida en el servidor
 * en cada página/acción y, además, mediante RLS en PostgreSQL.
 */
export async function proxy(req: NextRequest) {
  // ACC-03: /registro es pública (el QR abre el flujo); con sesión se renueva igual que el portal.
  const ruta = req.nextUrl.pathname;
  const publica = ruta === "/registro" || ruta.startsWith("/registro/");
  const acceso = req.cookies.get(COOKIE_ACCESO)?.value;
  if (acceso && (await verificarToken(acceso, "acceso"))) {
    const r = NextResponse.next();
    r.headers.set("Cache-Control", "private, no-store");
    return r;
  }
  const destino = req.nextUrl.pathname + req.nextUrl.search;
  if (req.cookies.get(COOKIE_SESION)?.value) {
    const url = new URL("/api/auth/renovar", req.url);
    url.searchParams.set("siguiente", destino);
    return NextResponse.redirect(url);
  }
  if (publica) {
    const r = NextResponse.next();
    r.headers.set("Cache-Control", "private, no-store");
    return r;
  }
  return NextResponse.redirect(new URL("/acceso", req.url));
}

export const config = {
  // Rutas públicas: acceso, API (con su propia autorización), recursos estáticos.
  matcher: ["/((?!acceso|api/|_next/|favicon.ico|brand/|robots.txt).*)"],
};