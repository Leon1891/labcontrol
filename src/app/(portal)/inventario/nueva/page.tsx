import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requerirAdmin } from "@/lib/auth/sesion";
import { Encabezado } from "@/components/ui";
import { FormularioEstacion } from "../formulario-estacion";

export const metadata: Metadata = { title: "Registrar equipo" };

export default async function PaginaNuevaEstacion() {
  await requerirAdmin();
  return (
    <div className="aparecer mx-auto max-w-3xl">
      <Link href="/inventario" className="boton-fantasma -ml-2 mb-2 px-2 py-1 text-xs"><ArrowLeft className="size-3.5" aria-hidden /> Inventario</Link>
      <Encabezado titulo="Registrar equipo" descripcion="Registre la estación. Los componentes se asocian desde su ficha técnica." />
      <FormularioEstacion />
    </div>
  );
}
