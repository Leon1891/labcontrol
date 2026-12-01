import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requerirAdmin } from "@/lib/auth/sesion";
import { fichaEstacion } from "@/lib/consultas";
import { Encabezado } from "@/components/ui";
import { FormularioEstacion } from "../../formulario-estacion";

export const metadata: Metadata = { title: "Editar equipo" };

export default async function PaginaEditarEstacion({ params }: PageProps<"/inventario/[codigo]/editar">) {
  const u = await requerirAdmin();
  const { codigo } = await params;
  const e = await fichaEstacion(u, decodeURIComponent(codigo).toUpperCase());
  if (!e) notFound();
  return (
    <div className="aparecer mx-auto max-w-3xl">
      <Link href={`/inventario/${encodeURIComponent(e.codigo)}`} className="boton-fantasma -ml-2 mb-2 px-2 py-1 text-xs"><ArrowLeft className="size-3.5" aria-hidden /> {e.codigo}</Link>
      <Encabezado titulo={`Editar ${e.codigo}`} descripcion="Los cambios relevantes quedan registrados en el historial." />
      <FormularioEstacion
        estacion={{
          id: e.id,
          codigo: e.codigo,
          nombre: e.nombre,
          codigoPatrimonial: e.codigoPatrimonial,
          numeroSerie: e.numeroSerie,
          numeroCaja: e.numeroCaja,
          fabricante: e.fabricante,
          modelo: e.modelo,
          estado: e.estado,
          ubicacionMapa: e.ubicacionMapa,
          posX: e.posX,
          posY: e.posY,
          notas: e.notas,
          esExterna: e.esExterna,
        }}
      />
    </div>
  );
}
