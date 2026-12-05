import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, QrCode } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { distribucionLaboratorio, sesionLaboratorioAbierta, usosActivos } from "@/lib/consultas";
import { duracionEntre, hora } from "@/lib/formato";
import { Encabezado } from "@/components/ui";
import { MapaLaboratorio } from "./mapa";
import { EditorDistribucion } from "./editor-distribucion";
import { Supervision } from "./supervision";

export const metadata: Metadata = { title: "Laboratorio" };

export default async function PaginaLaboratorio({ searchParams }: PageProps<"/laboratorio">) {
  const u = await requerirPersonal();
  const [plano, sesion, activos, sp] = await Promise.all([distribucionLaboratorio(u), sesionLaboratorioAbierta(u), usosActivos(u), searchParams]);
  const esAdmin = u.rol === "ADMINISTRADOR";
  const editando = esAdmin && sp.editar === "1";

  if (editando) {
    return (
      <div className="aparecer">
        <Encabezado titulo="Editar distribución" descripcion="Reorganiza las computadoras del plano. Los cambios se aplican al pulsar «Guardar»." />
        {/* key: si otra persona guarda, el editor se reinicia con la versión vigente */}
        <EditorDistribucion key={plano.version} version={plano.version} posiciones={plano.posiciones} equipos={plano.equipos} />
      </div>
    );
  }

  return (
    <div className="aparecer">
      <Encabezado
        titulo="Laboratorio"
        descripcion="Selecciona las computadoras directamente en el plano."
        acciones={
          <div className="flex flex-wrap gap-2">
            {esAdmin && (
              <Link href="/laboratorio?editar=1" className="boton-secundario">
                <LayoutGrid className="size-4" aria-hidden /> Editar distribución
              </Link>
            )}
            <Link href="/qr/pantalla" className="boton-secundario" target="_blank">
              <QrCode className="size-4" aria-hidden /> QR para estudiantes
            </Link>
          </div>
        }
      />
      {sp.guardado === "1" && (
        <p role="status" className="mb-4 rounded-xl bg-disponible-fondo px-4 py-2.5 text-sm text-disponible-tinta">La nueva distribución se guardó correctamente.</p>
      )}
      <MapaLaboratorio
        estaciones={plano.equipos}
        posiciones={plano.posiciones}
        entradaAbierta={sesion ? hora(sesion.entradaEn) : null}
        modoFalla={sp.falla === "1"}
        actualizado={hora(new Date())}
      />
      <Supervision
        filas={activos.map((a) => ({ id: a.id, estacion: a.estacion, nombre: a.nombre, rol: a.rol ?? "", desde: hora(a.inicioEn), duracion: duracionEntre(a.inicioEn) }))}
      />
    </div>
  );
}
