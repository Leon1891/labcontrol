"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, History, LayoutDashboard, Map, Package, ShieldCheck, Wrench } from "lucide-react";

const ENLACES = [
  { href: "/", etiqueta: "Inicio", icono: LayoutDashboard },
  { href: "/laboratorio", etiqueta: "Laboratorio", icono: Map },
  { href: "/inventario", etiqueta: "Inventario", icono: Package },
  { href: "/historial", etiqueta: "Historial", icono: History },
  // En el teléfono se llega desde Inicio y desde la ficha de cada equipo.
  { href: "/incidencias", etiqueta: "Incidencias", icono: Wrench, soloEscritorio: true },
    // ACC-09. En el teléfono se llega desde Historial (la barra inferior tiene 5 espacios).
  { href: "/reportes/uso", etiqueta: "Reportes", icono: BarChart3, soloEscritorio: true },
  { href: "/administracion", etiqueta: "Administración", icono: ShieldCheck, soloAdmin: true },
] as const;

function activo(ruta: string, href: string) {
  return href === "/" ? ruta === "/" : ruta === href || ruta.startsWith(href + "/");
}

export function NavegacionLateral({ esAdmin }: { esAdmin: boolean }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-col gap-1">
      {ENLACES.filter((e) => !("soloAdmin" in e) || esAdmin).map(({ href, etiqueta, icono: Icono }) => {
        const a = activo(ruta, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={a ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
              a ? "bg-institucional text-white shadow-sm" : "text-tenue hover:bg-niebla hover:text-tinta"
            }`}
          >
            <Icono className="size-[18px]" aria-hidden strokeWidth={1.8} />
            {etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavegacionInferior({ esAdmin }: { esAdmin: boolean }) {
  const ruta = usePathname();
  const enlaces = ENLACES.filter((e) => (!("soloAdmin" in e) || esAdmin) && !("soloEscritorio" in e));
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-borde bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {enlaces.map(({ href, etiqueta, icono: Icono }) => {
          const a = activo(ruta, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={a ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-[10.5px] font-medium ${a ? "text-institucional" : "text-sutil"}`}
              >
                <span className={`rounded-full px-3 py-0.5 ${a ? "bg-institucional-50" : ""}`}>
                  <Icono className="size-5" aria-hidden strokeWidth={a ? 2.1 : 1.8} />
                </span>
                {etiqueta === "Administración" ? "Admin" : etiqueta}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
