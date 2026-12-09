import { LogOut } from "lucide-react";
import { AvisoEntornoPruebas } from "@/components/aviso-entorno";
import { Marca } from "@/components/marca";
import { NavegacionInferior, NavegacionLateral } from "@/components/navegacion";
import { requerirPersonal } from "@/lib/auth/sesion";
import { cerrarSesion } from "../acceso/acciones";

export default async function LayoutPortal({ children }: LayoutProps<"/">) {
  const u = await requerirPersonal();
  const esAdmin = u.rol === "ADMINISTRADOR";
  const iniciales = u.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

  return (
    <div className="min-h-dvh lg:pl-64">
      <AvisoEntornoPruebas />
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-borde bg-white px-4 py-5 lg:flex">
        <div className="px-2 pb-6">
          <Marca />
        </div>
        <NavegacionLateral esAdmin={esAdmin} />
        <div className="mt-auto rounded-xl border border-borde p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-full bg-institucional-50 text-xs font-semibold text-institucional">{iniciales}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{u.nombre}</p>
              <p className="truncate text-xs text-sutil">{esAdmin ? "Administrador" : "Ingeniero"}</p>
            </div>
          </div>
          <form action={cerrarSesion} className="mt-3">
            <button className="boton-secundario w-full py-2 text-xs">
              <LogOut className="size-3.5" aria-hidden /> Cerrar sesión
            </button>
          </form>
        </div>
        <p className="mt-4 px-2 text-[11px] leading-snug text-sutil">Ingeniería en Sistemas<br />UNAH Comayagua</p>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-borde bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <Marca compacta />
        <form action={cerrarSesion}>
          <button className="boton-fantasma px-2.5 py-2" aria-label="Cerrar sesión">
            <span className="grid size-8 place-items-center rounded-full bg-institucional-50 text-[11px] font-semibold text-institucional">{iniciales}</span>
            <LogOut className="size-4" aria-hidden />
          </button>
        </form>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-9">{children}</main>
      <NavegacionInferior esAdmin={esAdmin} />
    </div>
  );
}
