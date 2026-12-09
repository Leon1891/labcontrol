import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { QrCode } from "lucide-react";
import { LogoCarrera, LogoUnah } from "@/components/marca";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { estacionesLaboratorio, sesionLaboratorioAbierta } from "@/lib/consultas";
import { env, secretoQr } from "@/lib/env";
import { duracionEntre, fecha, hora } from "@/lib/formato";
import { misUsos } from "@/lib/uso";
import { esTokenRegistroVigente } from "@/lib/qr";
import { FormularioRegistro } from "./formulario";
import { PanelEstudiante } from "./panel";

export const metadata: Metadata = { title: "Registro de uso" };

/**
 * ACC-03: flujo de estudiantes desde el teléfono (pantalla simplificada, sin portal).
 *  - Sin sesión y sin QR válido: se pide escanear el QR del laboratorio.
 *  - Sin sesión y con QR válido: correo estudiantil → código de un solo uso.
 *  - Con sesión de ESTUDIANTE: entrada, elegir una estación, liberarla y salir.
 * El personal (ADMINISTRADOR o INGENIERO) vuelve al portal.
 */
export default async function PaginaRegistro({ searchParams }: PageProps<"/registro">) {
  const u = await obtenerUsuario();
  if (u && u.rol !== "ESTUDIANTE") redirect("/");

  let contenido: ReactNode;
  if (u) {
    const [estaciones, sesion, propios] = await Promise.all([estacionesLaboratorio(u), sesionLaboratorioAbierta(u), misUsos(u)]);
    contenido = (
      <PanelEstudiante
        nombre={u.nombre}
        entradaAbierta={sesion ? hora(sesion.entradaEn) : null}
        disponibles={estaciones.filter((e) => e.estado === "disponible" && e.posicionId && e.categoria === "LABORATORIO").map((e) => ({ id: e.id, numero: e.numero }))}
        enUso={estaciones.filter((e) => e.usoPropioId).map((e) => ({ usoId: e.usoPropioId!, nombre: e.nombre }))}
        actualizado={hora(new Date())}
        historial={propios.map((x) => ({
          id: x.id,
          texto: `${x.estacion.codigo} · ${fecha(x.inicioEn)} ${hora(x.inicioEn)}`,
          duracion: x.finEn ? duracionEntre(x.inicioEn, x.finEn) : "En uso",
        }))}
      />
    );
  } else {
    const sp = await searchParams;
    const q = typeof sp.q === "string" ? sp.q : "";
        contenido = esTokenRegistroVigente(q, secretoQr(), env().QR_VENTANA_SEGUNDOS) ? (
      <div className="tarjeta p-6">
        <FormularioRegistro q={q} dominios={env().DOMINIOS_ESTUDIANTES} />
      </div>
    ) : (
      <div className="tarjeta p-6 text-center">
        <QrCode className="mx-auto size-10 text-institucional" aria-hidden strokeWidth={1.5} />
        <h2 className="mt-3 text-[17px] font-semibold text-institucional">Escanea el código QR del laboratorio</h2>
        <p className="mt-1 text-sm text-tenue">Para registrar tu uso, escanea con tu teléfono el código QR que se muestra en la pantalla del laboratorio. El código cambia cada minuto: si escaneaste una foto o un código anterior, vuelve a escanear.</p>
      </div>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-8">
      <div className="aparecer w-full max-w-[420px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex items-center gap-4">
            <LogoUnah alto={44} />
            <LogoCarrera tam={72} />
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight text-institucional">Registro de uso</h1>
          <p className="mt-0.5 text-xs text-sutil">Laboratorio de Ingeniería en Sistemas — UNAH Comayagua</p>
        </div>
        {contenido}
        <div className="mx-auto mt-6 h-0.5 w-10 rounded-full bg-dorado/70" />
      </div>
    </main>
  );
}