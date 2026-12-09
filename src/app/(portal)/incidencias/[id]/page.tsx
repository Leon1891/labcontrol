import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { detalleIncidencia, personalAsignable } from "@/lib/consultas/incidencias";
import { ESTADO_INCIDENCIA } from "@/lib/incidencias";
import { fechaHora } from "@/lib/formato";
import { Dato, Insignia } from "@/components/ui";
import type { EstadoIncidencia } from "@/generated/prisma/enums";
import { FormAsignacion, FormComentario, FormEstado } from "./formularios";

export const metadata: Metadata = { title: "Incidencia" };

const TONO = { ABIERTA: "aviso", EN_PROCESO: "dorado", RESUELTA: "auto" } as const satisfies Record<EstadoIncidencia, "aviso" | "dorado" | "auto">;

export default async function DetalleIncidencia({ params }: PageProps<"/incidencias/[id]">) {
  const u = await requerirPersonal();
  const { id } = await params;
  // Un valor que no sea UUID haría fallar la consulta en PostgreSQL (error 500).
  if (!z.string().uuid().safeParse(id).success) notFound();

  const i = await detalleIncidencia(u, id);
  if (!i) notFound();
  const personal = await personalAsignable(u);

  const nombre = (uid: string | null) => (uid ? (i.nombres[uid] ?? "Otro usuario") : "Sistema");
  const resuelta = i.estado === "RESUELTA";

  type Paso = { clave: string; fecha: Date; titulo: string; detalle?: string | null; autor: string };
  const linea: Paso[] = [
    { clave: "reporte", fecha: i.creadaEn, titulo: "Falla reportada", detalle: i.descripcion, autor: nombre(i.reportadaPorId) },
    ...i.eventos.map((e): Paso => {
      const titulo =
        e.tipo === "ESTADO"
          ? `Cambió de «${e.estadoAnterior ? ESTADO_INCIDENCIA[e.estadoAnterior] : "—"}» a «${e.estadoNuevo ? ESTADO_INCIDENCIA[e.estadoNuevo] : "—"}»`
          : e.tipo === "ASIGNACION"
            ? "Asignación"
            : "Comentario";
      return { clave: e.id, fecha: e.creadoEn, titulo, detalle: e.comentario, autor: nombre(e.usuarioId) };
    }),
  ];

  return (
    <div className="aparecer">
      <Link href="/incidencias" className="boton-fantasma -ml-2 mb-2 px-2 py-1 text-xs">
        <ArrowLeft className="size-3.5" aria-hidden /> Incidencias
      </Link>

      <header className="tarjeta mb-5 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Estación {i.estacion.codigo}</h1>
          <Insignia tono={TONO[i.estado]}>{ESTADO_INCIDENCIA[i.estado]}</Insignia>
        </div>
        <p className="mt-1 text-sm text-tenue">{i.estacion.nombre}</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Dato etiqueta="Reportada" valor={fechaHora(i.creadaEn)} />
          <Dato etiqueta="Reportada por" valor={nombre(i.reportadaPorId)} />
          <Dato etiqueta="Atiende" valor={i.asignadaAId ? nombre(i.asignadaAId) : "Sin asignar"} />
          <Dato etiqueta="Resuelta" valor={i.resueltaEn ? fechaHora(i.resueltaEn) : "—"} />
        </dl>
        <p className="mt-4 text-xs text-sutil">
          <Link href={`/inventario/${encodeURIComponent(i.estacion.codigo)}`} className="font-medium text-tinta hover:underline">
            Ver ficha de la estación
          </Link>
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="tarjeta p-5" aria-labelledby="t-linea">
          <h2 id="t-linea" className="mb-4 text-[15px] font-semibold">Línea de tiempo</h2>
          <ol className="grid gap-4">
            {linea.map((p) => (
              <li key={p.clave} className="border-l-2 border-borde pl-4">
                <p className="text-sm font-medium text-tinta">{p.titulo}</p>
                {p.detalle && <p className="mt-0.5 whitespace-pre-line text-sm text-tenue">{p.detalle}</p>}
                <p className="mt-0.5 text-xs text-sutil">
                  {fechaHora(p.fecha)} · {p.autor}
                </p>
              </li>
            ))}
          </ol>

          {i.mantenimientos.length > 0 && (
            <div className="mt-6 border-t border-borde pt-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-sutil">Mantenimiento registrado</h3>
              <ul className="grid gap-2 text-sm">
                {i.mantenimientos.map((m) => (
                  <li key={m.id} className="text-tenue">
                    {m.descripcion} <span className="text-xs text-sutil">· {fechaHora(m.inicioEn)} · {nombre(m.realizadoPorId)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <aside className="grid content-start gap-5">
          {!resuelta && (
            <section className="tarjeta p-5" aria-labelledby="t-estado">
              <h2 id="t-estado" className="mb-3 text-[15px] font-semibold">Actualizar estado</h2>
              <FormEstado incidenciaId={i.id} estado={i.estado} />
            </section>
          )}
          {!resuelta && (
            <section className="tarjeta p-5" aria-labelledby="t-asig">
              <h2 id="t-asig" className="mb-3 text-[15px] font-semibold">Responsable</h2>
              <FormAsignacion
                incidenciaId={i.id}
                asignadaAId={i.asignadaAId}
                usuarioActualId={u.id}
                esAdmin={u.rol === "ADMINISTRADOR"}
                personal={personal}
              />
            </section>
          )}
          <section className="tarjeta p-5" aria-labelledby="t-com">
            <h2 id="t-com" className="mb-3 text-[15px] font-semibold">Comentarios</h2>
            <FormComentario incidenciaId={i.id} />
          </section>
        </aside>
      </div>
    </div>
  );
}
