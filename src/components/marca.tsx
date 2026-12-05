import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";

/**
 * Logotipo oficial de la UNAH: debe colocarse en public/brand/unah-logo.png (o .svg)
 * desde una fuente institucional autorizada. Si no existe, NO se genera una versión
 * artificial: se muestra únicamente la identidad textual.
 */
function rutaLogoUnah(): string | null {
  for (const nombre of ["unah-logo.svg", "unah-logo.png"]) {
    if (existsSync(path.join(process.cwd(), "public", "brand", nombre))) return `/brand/${nombre}`;
  }
  return null;
}

export function LogoUnah({ alto = 44 }: { alto?: number }) {
  const ruta = rutaLogoUnah();
  if (!ruta) return null;
  return <Image src={ruta} alt="Universidad Nacional Autónoma de Honduras" height={alto} width={alto * 2} style={{ height: alto, width: "auto" }} priority />;
}

/**
 * Logotipo oficial de la carrera de Ingeniería en Sistemas Computacionales (UNAH),
 * entregado por el propietario del proyecto (public/brand/ingenieria-sistemas-logo.png).
 */
export function LogoCarrera({ tam = 44 }: { tam?: number }) {
  return (
    <Image
      src="/brand/ingenieria-sistemas-logo.png"
      alt="Ingeniería en Sistemas Computacionales — UNAH"
      width={tam}
      height={tam}
      className="shrink-0 rounded-full"
      priority
    />
  );
}

/** Monograma de LabControl (marca propia del sistema, no institucional). */
export function Monograma({ tam = 36 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#142B49" />
      <rect x="10" y="11" width="20" height="13" rx="2.5" fill="none" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M16 29h8" stroke="#D4AF37" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M20 24v5" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  );
}

export function Marca({ compacta = false }: { compacta?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoCarrera tam={compacta ? 34 : 44} />
      <div className="leading-tight">
        <div className={`${compacta ? "text-[15px]" : "text-base"} font-semibold tracking-tight text-institucional`}>LabControl</div>
        {!compacta && <div className="text-xs text-tenue">Ingeniería en Sistemas · UNAH</div>}
      </div>
    </div>
  );
}
