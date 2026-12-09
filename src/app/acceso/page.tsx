import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AvisoEntornoPruebas } from "@/components/aviso-entorno";
import { LogoCarrera, LogoUnah } from "@/components/marca";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { env } from "@/lib/env";
import { FormularioAcceso } from "./formulario";

export const metadata: Metadata = { title: "Acceso" };

export default async function PaginaAcceso() {
  if (await obtenerUsuario()) redirect("/");
  return (
    <>
    <AvisoEntornoPruebas />
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="aparecer w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-5 flex items-center gap-4">
            <LogoUnah alto={52} />
            <LogoCarrera tam={88} />
          </div>
          <h1 className="text-[26px] font-semibold tracking-tight text-institucional">LabControl</h1>
          <p className="mt-1 text-sm text-tenue">Sistema de Gestión de Laboratorios</p>
          <p className="mt-0.5 text-xs text-sutil">Ingeniería en Sistemas — UNAH Comayagua</p>
        </div>
        <div className="tarjeta p-6 sm:p-7">
        <FormularioAcceso dominios={env().DOMINIOS_DOCENTES} modoPresentacion={env().ADMIN_CORREO_PRESENTACION !== ""} />
        </div>
        <p className="mt-6 text-center text-xs leading-relaxed text-sutil">
          Acceso exclusivo para personal docente autorizado por la jefatura de departamento.
          <br />
          No existe registro público de usuarios.
        </p>
        <div className="mx-auto mt-6 h-0.5 w-10 rounded-full bg-dorado/70" />
      </div>
    </main>
    </>
  );
}
