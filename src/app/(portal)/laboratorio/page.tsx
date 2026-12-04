import type { Metadata } from "next";
import Link from "next/link";
import { QrCode } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { estacionesLaboratorio, sesionLaboratorioAbierta } from "@/lib/consultas";
import { hora } from "@/lib/formato";
import { Encabezado } from "@/components/ui";
import { MapaLaboratorio } from "./mapa";

export const metadata: Metadata = { title: "Laboratorio" };

export default async function PaginaLaboratorio({ searchParams }: PageProps<"/laboratorio">) {
  const u = await requerirPersonal();
  const [estaciones, sesion, sp] = await Promise.all([estacionesLaboratorio(u), sesionLaboratorioAbierta(u), searchParams]);
  return (
    <div className="aparecer">
        <Encabezado
          titulo="Laboratorio"
          descripcion="Selecciona las computadoras directamente en el plano."
          acciones={
            <Link href="/qr/pantalla" className="boton-secundario" target="_blank">
              <QrCode className="size-4" aria-hidden /> QR para estudiantes
            </Link>
          }
        />
            <MapaLaboratorio
        estaciones={estaciones}
        entradaAbierta={sesion ? hora(sesion.entradaEn) : null}
        modoFalla={sp.falla === "1"}
        actualizado={hora(new Date())}
      />
    </div>
  );
}
