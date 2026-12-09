/**
 * Auditoría de AUSENCIA DE DATOS FICTICIOS en una base de LabControl.
 *
 *   npm run datos:verificar                 revisa la base de .env (MIGRATION_DATABASE_URL)
 *   npm run datos:verificar -- --informe    además guarda el informe en datos-privados/informes/
 *
 * Comprueba marcadores de demostración (prefijo DEMO-, es_sintetica/es_sintetico, correos
 * *.demo@ o de prueba, textos «demostración»/«prueba»), la procedencia del inventario y que los
 * registros de actividad (usos, incidencias, mantenimientos) pertenezcan a usuarios reales.
 * Termina con código 1 si encuentra algún dato ficticio.
 */
import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

type Chequeo = { nombre: string; consulta: string; esperado: "cero" | "informativo" };

const SOSPECHOSO = `'(demo|demostraci[oó]n|prueba|ficticio|sint[eé]tic|ejemplo|test)'`;

const CHEQUEOS: Chequeo[] = [
  { nombre: "Equipos marcados como sintéticos", consulta: `SELECT codigo AS detalle FROM estaciones WHERE es_sintetica`, esperado: "cero" },
  { nombre: "Equipos con código o texto de demostración", consulta: `SELECT codigo AS detalle FROM estaciones WHERE codigo ~* ${SOSPECHOSO} OR coalesce(codigo_patrimonial,'') ~* 'DEMO' OR nombre ~* ${SOSPECHOSO} OR coalesce(notas,'') ~* ${SOSPECHOSO}`, esperado: "cero" },
  { nombre: "Equipos externos de pruebas", consulta: `SELECT codigo AS detalle FROM estaciones WHERE es_externa`, esperado: "cero" },
  { nombre: "Equipos sin procedencia del inventario", consulta: `SELECT codigo AS detalle FROM estaciones WHERE procedencia IS NULL`, esperado: "cero" },
  { nombre: "Componentes marcados como sintéticos", consulta: `SELECT coalesce(codigo_patrimonial, numero_serie, id::text) AS detalle FROM componentes WHERE es_sintetico`, esperado: "cero" },
  { nombre: "Componentes con código o descripción de demostración", consulta: `SELECT coalesce(codigo_patrimonial, numero_serie, id::text) AS detalle FROM componentes WHERE coalesce(codigo_patrimonial,'') ~* 'DEMO' OR coalesce(descripcion,'') ~* ${SOSPECHOSO}`, esperado: "cero" },
  { nombre: "Componentes sin clave de importación (registrados a mano)", consulta: `SELECT coalesce(codigo_patrimonial, numero_serie, tipo::text) AS detalle FROM componentes WHERE clave_importacion IS NULL`, esperado: "informativo" },
  { nombre: "Códigos que contienen la palabra «pendiente»", consulta: `SELECT coalesce(codigo_patrimonial, numero_serie) AS detalle FROM componentes WHERE coalesce(codigo_patrimonial,'') ~* 'pendiente' OR coalesce(numero_serie,'') ~* 'pendiente'`, esperado: "cero" },
  { nombre: "Mobiliario sintético", consulta: `SELECT codigo_patrimonial AS detalle FROM mobiliario WHERE es_sintetico OR codigo_patrimonial ~* 'DEMO'`, esperado: "cero" },
  { nombre: "Usuarios de demostración o de prueba", consulta: `SELECT correo AS detalle FROM usuarios WHERE correo ~* ${SOSPECHOSO} OR nombre ~* ${SOSPECHOSO}`, esperado: "cero" },
  { nombre: "Usos registrados por usuarios de demostración", consulta: `SELECT s.id::text AS detalle FROM sesiones_uso s JOIN usuarios u ON u.id = s.usuario_id WHERE u.correo ~* ${SOSPECHOSO}`, esperado: "cero" },
  { nombre: "Incidencias de demostración", consulta: `SELECT i.id::text AS detalle FROM incidencias i JOIN usuarios u ON u.id = i.reportada_por_id WHERE u.correo ~* ${SOSPECHOSO} OR i.descripcion ~* ${SOSPECHOSO}`, esperado: "cero" },
  { nombre: "Auditoría de cargas de demostración", consulta: `SELECT accion AS detalle FROM auditoria WHERE accion ~* 'DEMO|SEED'`, esperado: "cero" },
  { nombre: "Capturas de hardware de equipos ajenos al inventario", consulta: `SELECT c.id::text AS detalle FROM capturas_hardware c JOIN estaciones e ON e.id = c.estacion_id WHERE e.es_externa OR e.es_sintetica`, esperado: "cero" },
];

const CONTEOS = [
  "estaciones", "componentes", "asignaciones_componentes", "mobiliario", "usuarios", "posiciones", "ubicaciones_estaciones",
  "sesiones_laboratorio", "sesiones_uso", "incidencias", "incidencias_eventos", "mantenimientos", "capturas_hardware", "importaciones_inventario", "auditoria",
];

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error("MIGRATION_DATABASE_URL no definido");
  const base = new URL(url).pathname.slice(1);
  const db = new Client({ connectionString: url });
  await db.connect();
  const l: string[] = [`# Verificación de ausencia de datos ficticios`, "", `- Base de datos: \`${base}\``, `- Fecha (UTC): ${new Date().toISOString()}`, ""];
  let fallas = 0;
  try {
    await db.query("BEGIN READ ONLY");
    await db.query("SELECT set_config('lc.contexto', 'mantenimiento', true)");
    l.push("## Comprobaciones", "", "| Comprobación | Resultado | Detalle |", "| --- | --- | --- |");
    for (const c of CHEQUEOS) {
      const filas = (await db.query<{ detalle: string }>(c.consulta)).rows;
      const ok = c.esperado === "informativo" || filas.length === 0;
      if (!ok) fallas++;
      const detalle = filas.slice(0, 12).map((f) => f.detalle).join(", ") + (filas.length > 12 ? ` … (+${filas.length - 12})` : "");
      l.push(`| ${c.nombre} | ${c.esperado === "informativo" ? `ℹ️ ${filas.length}` : ok ? "✅ 0" : `❌ ${filas.length}`} | ${detalle || "—"} |`);
      console.log(`${ok ? "PASA " : "FALLA"} | ${c.nombre}: ${filas.length}${detalle ? ` (${detalle})` : ""}`);
    }
    l.push("", "## Registros por tabla", "", "| Tabla | Registros |", "| --- | ---: |");
    for (const t of CONTEOS) {
      const n = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM "${t}"`)).rows[0].n;
      l.push(`| ${t} | ${n} |`);
    }
    const imp = (await db.query<{ archivo_nombre: string; archivo_sha256: string; creado_en: Date }>("SELECT archivo_nombre, archivo_sha256, creado_en FROM importaciones_inventario ORDER BY creado_en")).rows;
    l.push("", "## Procedencia (importaciones registradas)", "", "| Archivo | SHA-256 | Fecha (UTC) |", "| --- | --- | --- |");
    for (const i of imp) l.push(`| ${i.archivo_nombre} | \`${i.archivo_sha256.slice(0, 16)}…\` | ${i.creado_en.toISOString()} |`);
    await db.query("ROLLBACK");
  } finally {
    await db.end();
  }
  l.push("", fallas ? `**Resultado: se encontraron ${fallas} comprobación(es) con datos ficticios.**` : "**Resultado: no se encontraron datos ficticios.**", "");
  console.log(fallas ? `\n${fallas} comprobación(es) con datos ficticios.` : "\nSin datos ficticios.");
  if (process.argv.includes("--informe")) {
    const dir = path.join(process.cwd(), "datos-privados", "informes");
    mkdirSync(dir, { recursive: true });
    const salida = path.join(dir, `verificacion-datos-${base}-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.md`);
    writeFileSync(salida, l.join("\n"));
    console.log(`Informe: ${path.relative(process.cwd(), salida)}`);
  }
  if (fallas) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
