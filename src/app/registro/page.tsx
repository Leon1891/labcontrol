import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { LogoUnah, Monograma } from "@/components/marca";
import { requerirEstudiante } from "@/lib/auth/sesion";
import { cerrarSesion } from "../acceso/acciones";

export const metadata: Metadata = { title: "Registro de uso" };

/**
 * Flujo simplificado de estudiantes (ACC-01). Los estudiantes no ven el portal: el
 * registro de entrada, selección de estación y salida desde el teléfono llega con ACC-03.
 */
export default async function PaginaRegistro() {
  const u = await requerirEstudiante();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="aparecer w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-5 flex items-center gap-4">
            <LogoUnah alto={52} />
            <Monograma tam={48} />
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight text-institucional">Registro de uso del laboratorio</h1>
        </div>
        <div className="tarjeta p-6 text-center">
          <p className="text-sm">Hola, <b className="font-medium">{u.nombre}</b>.</p>
          <p className="mt-2 text-sm text-tenue">El registro de entrada y de estación desde el teléfono estará disponible próximamente.</p>
          <form action={cerrarSesion} className="mt-5">
            <button className="boton-secundario w-full">
              <LogOut className="size-4" aria-hidden /> Cerrar sesión
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}