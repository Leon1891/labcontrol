/**
 * Crea una base de datos PostgreSQL vacía con la misma configuración de seguridad que
 * docker/postgres/init/01-roles.sh (propietario labcontrol_migrator, zona horaria UTC,
 * esquema public sin privilegios para PUBLIC y solo USAGE para labcontrol_app).
 *
 *   npx tsx scripts/crear-base.ts <nombre>               crea la base (falla si ya existe)
 *   npx tsx scripts/crear-base.ts <nombre> --reemplazar  la elimina y la vuelve a crear
 *                                                        (SOLO bases cuyo nombre contiene «prueba»)
 *
 * Usos: base de pruebas aislada, verificación de restauración de respaldos y construcción de
 * la base definitiva limpia. Nunca reemplaza la base de producción: para ello no hay opción.
 * Requiere POSTGRES_SUPERUSER y POSTGRES_SUPERUSER_PASSWORD en .env (no se muestran).
 */
import "dotenv/config";
import { Client } from "pg";

const NOMBRE_VALIDO = /^[a-z][a-z0-9_]{2,62}$/;

async function main() {
  const [nombre] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const reemplazar = process.argv.includes("--reemplazar");
  if (!nombre || !NOMBRE_VALIDO.test(nombre)) {
    console.error("Uso: npx tsx scripts/crear-base.ts <nombre_en_minusculas> [--reemplazar]");
    process.exit(2);
  }
  if (reemplazar && !nombre.includes("prueba")) {
    console.error("Solo se puede reemplazar una base de PRUEBAS (su nombre debe contener «prueba»).");
    process.exit(2);
  }
  const usuario = process.env.POSTGRES_SUPERUSER ?? "labcontrol_root";
  const clave = process.env.POSTGRES_SUPERUSER_PASSWORD;
  if (!clave) throw new Error("POSTGRES_SUPERUSER_PASSWORD no está definido en .env");
  const destino = new URL(process.env.MIGRATION_DATABASE_URL ?? "postgresql://127.0.0.1:5433/labcontrol");

  const conectar = async (base: string) => {
    const c = new Client({ host: destino.hostname, port: Number(destino.port || 5432), user: usuario, password: clave, database: base });
    await c.connect();
    return c;
  };

  const admin = await conectar("postgres");
  try {
    const existe = (await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [nombre])).rowCount;
    if (existe && !reemplazar) throw new Error(`La base «${nombre}» ya existe. No se modificó nada.`);
    if (existe) {
      await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()", [nombre]);
      await admin.query(`DROP DATABASE "${nombre}"`);
    }
    await admin.query(`CREATE DATABASE "${nombre}" OWNER labcontrol_migrator`);
    await admin.query(`ALTER DATABASE "${nombre}" SET timezone TO 'UTC'`);
  } finally {
    await admin.end();
  }

  const base = await conectar(nombre);
  try {
    await base.query("REVOKE ALL ON SCHEMA public FROM PUBLIC");
    await base.query("ALTER SCHEMA public OWNER TO labcontrol_migrator");
    await base.query("GRANT USAGE ON SCHEMA public TO labcontrol_app");
  } finally {
    await base.end();
  }
  console.log(`Base «${nombre}» creada (vacía). Siguiente paso: migraciones (prisma migrate deploy).`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
