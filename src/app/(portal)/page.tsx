import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, ArrowRight, ClipboardList, Cpu, LogIn, Map, PackagePlus, Wrench } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { actividadReciente, estacionesLaboratorio, sesionLaboratorioAbierta } from "@/lib/consultas";
import { resumenInventario } from "@/lib/consultas/inventario-pendiente";
import { ESTADO_VISUAL, type EstadoVisual } from "@/lib/estado";
import { relativo } from "@/lib/formato";
import { Encabezado, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Inicio" };

const ICONO_ACTIVIDAD = { uso: Cpu, liberada: Cpu, falla: AlertTriangle, captura: Cpu } as const;

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  const u = await requerirPersonal();
  const [estaciones, actividad, sesion, inventario, sp] = await Promise.all([
    estacionesLaboratorio(u),
    actividadReciente(u),
    sesionLaboratorioAbierta(u),
    resumenInventario(u),
    searchParams,
  ]);
  // Solo cuentan las computadoras ubicadas en el plano: las demás aún no pueden usarse.
  const ubicadas = estaciones.filter((x) => x.posX !== null && x.posY !== null);
  const sinUbicar = estaciones.length - ubicadas.length;
  const conteo = (e: EstadoVisual) => ubicadas.filter((x) => x.estado === e).length;
  const tarjetas: { etiqueta: string; valor: number; estado?: EstadoVisual }[] = [
    { etiqueta: "En el mapa", valor: ubicadas.length },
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

      {sinUbicar > 0 && (
        <p className="mt-3 rounded-lg bg-niebla px-3 py-2 text-xs text-tenue">
          {ubicadas.length === 0 ? "Ninguna computadora está ubicada todavía en el mapa" : `${sinUbicar} computadora(s) del inventario aún sin ubicar en el mapa`}. Un administrador las coloca desde{" "}
          <Link href="/laboratorio" className="font-medium text-institucional hover:underline">Laboratorio → Editar distribución</Link>.
        </p>
      )}

      <Link href="/inventario/pendientes" className="tarjeta group mt-4 flex flex-col gap-3 p-5 transition hover:shadow-[var(--shadow-elevada)] sm:flex-row sm:items-center">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-institucional-50 text-institucional"><ClipboardList className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Inventario físico: {inventario.avance.toLocaleString("es-HN", { maximumFractionDigits: 1 })} % registrado y confirmado</p>
          <p className="text-xs text-tenue">
            {inventario.componentes === 0
              ? "No hay información de inventario disponible."
              : `${inventario.equipos} equipos · ${inventario.componentes} componentes · ${inventario.sinRegistrar} pendientes de registrar · ${inventario.porVerificar} pendientes de verificación`}
          </p>
          {inventario.componentes > 0 && (
            <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-niebla" aria-hidden>
              <div className="bg-institucional" style={{ width: `${(inventario.confirmados / inventario.componentes) * 100}%` }} />
              <div className="bg-dorado" style={{ width: `${(inventario.porVerificar / inventario.componentes) * 100}%` }} />
            </div>
          )}
        </div>
        <ArrowRight className="hidden size-4 text-sutil transition group-hover:translate-x-0.5 sm:block" aria-hidden />
      </Link>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="tarjeta p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Actividad reciente</h2>
            <Link href="/historial" className="text-xs font-medium text-tenue hover:text-tinta">Ver historial</Link>
          </div>
          {actividad.length === 0 ? (
            <Vacio titulo="No hay registros de utilización" texto="Los usos, fallas y capturas reales aparecerán aquí en cuanto ocurran." />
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
            <AccionRapida href="/incidencias" icono={AlertTriangle} titulo="Incidencias" texto="Seguimiento y resolución de fallas" />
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
