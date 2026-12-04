import Link from "next/link";
import type { Metadata } from "next";
import { requerirPersonal } from "@/lib/auth/sesion";
import { historial } from "@/lib/consultas";
import { TIPO_COMPONENTE } from "@/lib/estado";
import { fechaHora } from "@/lib/formato";
import { Encabezado, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Historial" };

/** ACC-06: cómo terminó cada sesión de uso. */
const CIERRE: Record<string, string> = {
  USUARIO: "liberada por la persona",
  SALIDA: "al registrar la salida",
  ADMIN: "cerrada por el personal",
  AUTOMATICO: "cierre automático por tiempo",
};

const PESTANAS = [
  { id: "entradas", etiqueta: "Entradas y salidas" },
  { id: "uso", etiqueta: "Utilización" },
  { id: "fallas", etiqueta: "Fallas" },
  { id: "reparaciones", etiqueta: "Reparaciones" },
  { id: "componentes", etiqueta: "Componentes" },
] as const;

export default async function PaginaHistorial({ searchParams }: PageProps<"/historial">) {
  const u = await requerirPersonal();
  const sp = await searchParams;
  const pestana = PESTANAS.find((p) => p.id === sp.ver)?.id ?? "entradas";
  const h = await historial(u);
  const quien = (id: string) => h.nombres[id] ?? "Otro usuario";
  const filas: { id: string; principal: string; secundario: string; fecha: Date }[] =
    pestana === "entradas"
      ? h.entradas.map((x) => ({ id: x.id, principal: quien(x.usuarioId), secundario: x.salidaEn ? `Salida: ${fechaHora(x.salidaEn)}` : "Sin salida registrada", fecha: x.entradaEn }))
      : pestana === "uso"
               ? h.usos.map((x) => ({
            id: x.id,
            principal: `${x.estacion.codigo} · ${quien(x.usuarioId)}`,
            secundario: x.finEn
              ? `Cerrada: ${fechaHora(x.finEn)} · ${x.cerradaPor ? CIERRE[x.cerradaPor] : "Liberada"}${x.motivoCierre ? ` — ${x.motivoCierre}` : ""}`
              : "En uso",
            fecha: x.inicioEn,
          }))
        : pestana === "fallas"
          ? h.fallas.map((x) => ({ id: x.id, principal: `${x.estacion.codigo} · ${x.descripcion}`, secundario: `${quien(x.reportadaPorId)} · ${x.estado === "RESUELTA" ? "Resuelta" : "Abierta"}`, fecha: x.creadaEn }))
          : pestana === "reparaciones"
            ? h.mantenimientos.map((x) => ({ id: x.id, principal: `${x.estacion.codigo} · ${x.descripcion}`, secundario: quien(x.realizadoPorId), fecha: x.inicioEn }))
            : h.cambiosComponentes.map((x) => ({
                id: x.id,
                principal: `${TIPO_COMPONENTE[x.componente.tipo]} ${x.componente.codigoPatrimonial ?? ""} → ${x.estacion.codigo}`,
                secundario: x.retiradoEn ? `Retirado: ${fechaHora(x.retiradoEn)}` : (x.motivo ?? "Asignado"),
                fecha: x.asignadoEn,
              }));

  return (
    <div className="aparecer">
      <Encabezado titulo="Historial" descripcion={u.rol === "ADMINISTRADOR" ? "Registro completo del laboratorio." : "Tus registros y los eventos técnicos del laboratorio."} />
      <nav aria-label="Tipo de historial" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {PESTANAS.map((p) => (
          <Link key={p.id} href={`/historial?ver=${p.id}`} aria-current={p.id === pestana ? "page" : undefined}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${p.id === pestana ? "border-institucional bg-institucional text-white" : "border-borde bg-white text-tenue hover:text-tinta"}`}>
            {p.etiqueta}
          </Link>
        ))}
      </nav>
      {filas.length === 0 ? <Vacio titulo="Sin registros" /> : (
        <ul className="tarjeta divide-y divide-borde">
          {filas.map((f) => (
            <li key={f.id} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{f.principal}</p>
                <p className="text-xs text-tenue">{f.secundario}</p>
              </div>
              <time className="text-xs text-sutil" dateTime={f.fecha.toISOString()}>{fechaHora(f.fecha)}</time>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-sutil">Horas en zona America/Tegucigalpa. Últimos 50 registros.</p>
    </div>
  );
}
