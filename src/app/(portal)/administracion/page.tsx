import type { Metadata } from "next";
import QRCode from "qrcode";
import { Printer } from "lucide-react";
import { requerirAdmin } from "@/lib/auth/sesion";
import { conContexto } from "@/lib/db";
import { env } from "@/lib/env";
import { listarDominios } from "@/lib/correo";
import { fechaHora } from "@/lib/formato";
import { cambiarRol, revocarAcceso } from "@/app/acciones/administracion";
import { Encabezado, Insignia } from "@/components/ui";
import { FormularioAutorizar } from "./formulario";

export const metadata: Metadata = { title: "Administración" };

const ERRORES: Record<string, string> = {
  "rol-correo": "Solo una cuenta con correo docente puede ser administrador o ingeniero.",
  rol: "No se pudo cambiar el rol. Inténtalo de nuevo.",
};

export default async function PaginaAdministracion({ searchParams }: PageProps<"/administracion">) {
  const u = await requerirAdmin();
  const { error } = await searchParams;
  const mensajeError = typeof error === "string" ? ERRORES[error] : undefined;
  const { usuarios, auditoria } = await conContexto({ usuarioId: u.id }, async (tx) => ({
    usuarios: await tx.usuario.findMany({ orderBy: [{ activo: "desc" }, { nombre: "asc" }] }),
    auditoria: await tx.auditoria.findMany({ orderBy: { creadoEn: "desc" }, take: 25 }),
  }));
  const nombres = new Map(usuarios.map((x) => [x.id, x.nombre]));
  // El QR solo contiene la URL pública de acceso: no incluye credenciales ni concede acceso.
  const urlAcceso = new URL("/acceso", env().APP_URL).toString();
  const qr = await QRCode.toString(urlAcceso, { type: "svg", margin: 1, color: { dark: "#142B49", light: "#FFFFFF" } });

  return (
    <div className="aparecer">
      <Encabezado titulo="Administración" descripcion="Usuarios autorizados, roles, auditoría y código QR de acceso." />
            {mensajeError && (
        <p role="alert" className="mb-5 rounded-lg bg-ocupada-fondo px-3 py-2 text-sm text-ocupada-tinta">{mensajeError}</p>
      )}

      <section className="tarjeta mb-5 p-5">
        <h2 className="mb-1 text-[15px] font-semibold">Autorizar acceso</h2>
          <p className="mb-4 text-xs text-sutil">Solo correos docentes {listarDominios(env().DOMINIOS_DOCENTES)}. Las cuentas estudiantiles y externas se rechazan.</p>
        <FormularioAutorizar dominios={env().DOMINIOS_DOCENTES} />
      </section>

      <section className="tarjeta mb-5 overflow-hidden">
        <h2 className="px-5 pt-5 text-[15px] font-semibold">Usuarios autorizados</h2>
        <ul className="mt-3 divide-y divide-borde">
          {usuarios.map((x) => (
            <li key={x.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {x.nombre}
                  <Insignia tono={x.rol === "ADMINISTRADOR" ? "dorado" : "neutro"}>{x.rol === "ADMINISTRADOR" ? "Administrador" : x.rol === "INGENIERO" ? "Ingeniero" : "Estudiante"}</Insignia>
                  {!x.activo && <Insignia tono="aviso">Revocado</Insignia>}
                </p>
                <p className="truncate text-xs text-tenue">{x.correo}{x.revocadoEn ? ` · revocado ${fechaHora(x.revocadoEn)}` : ""}</p>
              </div>
              {x.id !== u.id && x.activo && (
                <div className="flex gap-2">
                  {x.rol !== "ESTUDIANTE" && (
                    <form action={cambiarRol}>
                      <input type="hidden" name="usuarioId" value={x.id} />
                      <input type="hidden" name="rol" value={x.rol === "ADMINISTRADOR" ? "INGENIERO" : "ADMINISTRADOR"} />
                      <button className="boton-secundario px-3 py-1.5 text-xs">{x.rol === "ADMINISTRADOR" ? "Hacer ingeniero" : "Hacer administrador"}</button>
                    </form>
                  )}
                  <form action={revocarAcceso}>
                    <input type="hidden" name="usuarioId" value={x.id} />
                    <button className="boton-secundario px-3 py-1.5 text-xs text-ocupada-tinta">Revocar acceso</button>
                  </form>
                </div>
              )}
              {x.id === u.id && <span className="text-xs text-sutil">Tu cuenta</span>}
            </li>
          ))}
        </ul>
        <p className="px-5 pb-4 pt-2 text-xs text-sutil">Para restituir un acceso revocado, vuelva a autorizar el correo.</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="tarjeta p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Auditoría reciente</h2>
          <ul className="divide-y divide-borde text-sm">
            {auditoria.map((a) => (
              <li key={String(a.id)} className="flex flex-col py-2 sm:flex-row sm:justify-between">
                <span><span className="font-medium">{a.accion.replaceAll("_", " ").toLowerCase()}</span> <span className="text-xs text-tenue">· {a.usuarioId ? (nombres.get(a.usuarioId) ?? "Usuario") : "Sistema"} · {a.entidad}</span></span>
                <time className="text-xs text-sutil">{fechaHora(a.creadoEn)}</time>
              </li>
            ))}
          </ul>
        </section>
        <section className="tarjeta p-5 text-center">
          <h2 className="mb-1 text-[15px] font-semibold">QR de la entrada</h2>
          <p className="mb-3 text-xs text-sutil">Dirige a la página de acceso. No contiene credenciales ni concede acceso por sí solo.</p>
          <div className="mx-auto w-48" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-2 break-all font-mono text-[11px] text-tenue">{urlAcceso}</p>
          <a href="/qr" className="boton-secundario mt-3 text-xs" target="_blank"><Printer className="size-3.5" aria-hidden /> Versión imprimible</a>
        </section>
      </div>
    </div>
  );
}
