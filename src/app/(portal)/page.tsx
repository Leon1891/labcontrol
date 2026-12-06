import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, ArrowRight, Cpu, LogIn, Map, PackagePlus, Wrench } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { actividadReciente, estacionesLaboratorio, sesionLaboratorioAbierta } from "@/lib/consultas";
import { ESTADO_VISUAL, type EstadoVisual } from "@/lib/estado";
import { relativo } from "@/lib/formato";
import { Encabezado, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Inicio" };

const ICONO_ACTIVIDAD = { uso: Cpu, liberada: Cpu, falla: AlertTriangle, captura: Cpu } as const;

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  const u = await requerirPersonal();
  const [estaciones, actividad, sesion, sp] = await Promise.all([
    estacionesLaboratorio(u),
    actividadReciente(u),
    sesionLaboratorioAbierta(u),
    searchParams,
  ]);
  const conteo = (e: EstadoVisual) => estaciones.filter((x) => x.estado === e).length;
  const tarjetas: { etiqueta: string; valor: number; estado?: EstadoVisual }[] = [
    { etiqueta: "Computadoras", valor: estaciones.length },
    { etiqueta: "Disponibles", valor: conteo("disponible"), estado: "disponible" },
    { etiqueta: "Ocupadas", valor: conteo("ocupada"), estado: "ocupada" },
    { etiqueta: "Con falla", valor: conteo("falla"), estado: "falla" },
    { etiqueta: "Mantenimiento o baja", valor: conteo("mantenimiento") + conteo("fuera_servicio"), estado: "mantenimiento" },
  ];
  const primerNombre = u.nombre.split(" ")[0];

  return (
    <div className="aparecer">
      <Encabezado titulo={`Hola, ${primerNombre}`} descripcion="Resumen del Laboratorio de Ingeniería en Sistemas" />
      {sp.denegado && <p className="mb-4 rounded-lg bg-falla-fondo px-3 py-2 text-sm text-falla-tinta">Esa sección requiere permisos de administrador.</p>}

      <section aria-label="Resumen de estaciones" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tarjetas.map((t, i) => (
          <div key={t.etiqueta} className={`tarjeta p-4 ${i === 0 ? "col-span-2 sm:col-span-1" : ""}`}>
            <div className="flex items-center gap-2 text-xs text-tenue">
              {t.estado && <span aria-hidden className={`size-2 rounded-full ${ESTADO_VISUAL[t.estado].punto}`} />}
              {t.etiqueta}
            </div>
            <p className="mt-2 text-[28px] font-semibold leading-none tracking-tight">{t.valor}</p>
          </div>
        ))}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="tarjeta p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Actividad reciente</h2>
            <Link href="/historial" className="text-xs font-medium text-tenue hover:text-tinta">Ver historial</Link>
          </div>
          {actividad.length === 0 ? (
            <Vacio titulo="Sin actividad todavía" texto="Los usos, fallas y capturas aparecerán aquí." />
          ) : (
            <ul className="divide-y divide-borde">
              {actividad.map((a) => {
                const Icono = ICONO_ACTIVIDAD[a.tipo];
                return (
                  <li key={a.id} className="flex items-start gap-3 py-3">
                    <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${a.tipo === "falla" ? "bg-falla-fondo text-falla-tinta" : "bg-niebla text-tenue"}`}>
                      <Icono className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{a.texto}</p>
                      <p className="text-xs text-sutil">
                        <Link className="font-medium hover:underline" href={`/inventario/${a.estacion}`}>{a.estacion}</Link> · {relativo(a.fecha)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="tarjeta p-5">
          <h2 className="mb-4 text-[15px] font-semibold">Acciones rápidas</h2>
          <div className="grid gap-2">
            <AccionRapida href="/laboratorio" icono={sesion ? Map : LogIn} titulo={sesion ? "Seleccionar computadoras" : "Registrar entrada"} texto={sesion ? "Ya registraste tu entrada" : "Abre el mapa del laboratorio"} />
            <AccionRapida href="/laboratorio?falla=1" icono={Wrench} titulo="Reportar una falla" texto="Desde el mapa, en segundos" />
            {u.rol === "ADMINISTRADOR" && (
              <AccionRapida href="/inventario/nueva" icono={PackagePlus} titulo="Registrar equipo" texto="Nueva estación o componente" />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function AccionRapida({ href, icono: Icono, titulo, texto }: { href: string; icono: typeof Map; titulo: string; texto: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-xl border border-borde px-3.5 py-3 transition hover:border-seleccion hover:bg-seleccion-fondo/40">
      <span className="grid size-9 place-items-center rounded-lg bg-institucional-50 text-institucional">
        <Icono className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{titulo}</span>
        <span className="block text-xs text-sutil">{texto}</span>
      </span>
      <ArrowRight className="size-4 text-sutil transition group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
