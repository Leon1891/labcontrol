import { FlaskConical } from "lucide-react";

/**
 * true cuando el servidor usa una base de datos de PRUEBAS (nombre con «prueba»). Se deduce de
 * DATABASE_URL para que ningún entorno de demostración pueda confundirse con el sistema real.
 */
export function esEntornoDePruebas(): boolean {
  try {
    return /prueba/i.test(new URL(process.env.DATABASE_URL ?? "").pathname);
  } catch {
    return false;
  }
}

/** Franja visible en todas las pantallas del entorno de pruebas. */
export function AvisoEntornoPruebas() {
  if (!esEntornoDePruebas()) return null;
  return (
    <div role="note" className="sticky top-0 z-30 flex items-center justify-center gap-2 bg-falla-fondo px-4 py-1.5 text-center text-xs font-medium text-falla-tinta">
      <FlaskConical className="size-3.5 shrink-0" aria-hidden />
      Entorno de PRUEBAS con datos sintéticos — no es el inventario real del laboratorio.
    </div>
  );
}
