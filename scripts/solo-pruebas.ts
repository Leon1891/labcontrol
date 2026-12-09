/**
 * Protección compartida de los scripts de prueba: se niegan a ejecutarse si DATABASE_URL o
 * MIGRATION_DATABASE_URL no apuntan a una base de datos de PRUEBAS (nombre con «prueba»).
 * Así ninguna prueba automatizada puede escribir en el inventario real del laboratorio.
 */
export function baseDe(url: string | undefined): string {
  if (!url) return "";
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
  } catch {
    return "";
  }
}

export function exigirBaseDePruebas(variables: ("DATABASE_URL" | "MIGRATION_DATABASE_URL")[] = ["DATABASE_URL", "MIGRATION_DATABASE_URL"]): void {
  const fuera = variables.filter((v) => !/prueba/i.test(baseDe(process.env[v])));
  if (fuera.length > 0) {
    console.error(
      `Este script solo se ejecuta contra una base de datos de PRUEBAS (su nombre debe contener «prueba»).\n` +
        `Revise: ${fuera.map((v) => `${v} → «${baseDe(process.env[v]) || "sin definir"}»`).join(", ")}.\n` +
        `Ejemplo: npm run db:crear -- labcontrol_pruebas y exporte las URL apuntando a esa base.`,
    );
    process.exit(2);
  }
}
