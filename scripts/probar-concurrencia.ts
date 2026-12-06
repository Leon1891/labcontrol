/**
 * Pruebas de concurrencia del control de uso (ACC-05 y ACC-12).
 * Dos conexiones independientes intentan lo mismo AL MISMO TIEMPO (Promise.all):
 *  1. Dos personas, la misma estación      → solo una lo consigue (índice único parcial).
 *  2. Un estudiante, dos estaciones a la vez → solo una se registra (trigger con candado).
 * El resultado es determinista: la base de datos serializa la operación, sin importar el orden.
 * Usa datos sintéticos propios (prefijo DEMO-CONC / concurrencia.*) y los borra al terminar.
 *
 * Uso: npm run test:concurrencia   (requiere la base de datos levantada)
 */
import "dotenv/config";
import { Client } from "pg";

const resultados: { prueba: string; ok: boolean; detalle: string }[] = [];
const registrar = (prueba: string, ok: boolean, detalle = "") => resultados.push({ prueba, ok, detalle });

const IDS = {
  docenteA: "00000000-0000-4000-9000-00000000000a",
  docenteB: "00000000-0000-4000-9000-00000000000b",
  estudiante: "00000000-0000-4000-9000-00000000000c",
  labA: "00000000-0000-4000-9000-0000000000a1",
  labB: "00000000-0000-4000-9000-0000000000b1",
  labE: "00000000-0000-4000-9000-0000000000c1",
  est1: "00000000-0000-4000-9000-000000000e01",
  est2: "00000000-0000-4000-9000-000000000e02",
  est3: "00000000-0000-4000-9000-000000000e03",
};

async function limpiar(mig: Client) {
  await mig.query("BEGIN");
  await mig.query("SELECT set_config('lc.contexto', 'mantenimiento', true)");
  const usuarios = [IDS.docenteA, IDS.docenteB, IDS.estudiante];
  await mig.query("DELETE FROM sesiones_uso WHERE usuario_id = ANY($1::uuid[])", [usuarios]);
  await mig.query("DELETE FROM sesiones_laboratorio WHERE usuario_id = ANY($1::uuid[])", [usuarios]);
  await mig.query("DELETE FROM auditoria WHERE usuario_id = ANY($1::uuid[])", [usuarios]);
  await mig.query("DELETE FROM usuarios WHERE id = ANY($1::uuid[])", [usuarios]);
  await mig.query("DELETE FROM estaciones WHERE id = ANY($1::uuid[])", [[IDS.est1, IDS.est2, IDS.est3]]);
  await mig.query("COMMIT");
}

async function preparar(mig: Client) {
  await mig.query("BEGIN");
  await mig.query("SELECT set_config('lc.contexto', 'mantenimiento', true)");
  await mig.query(
    `INSERT INTO usuarios (id, correo, nombre, rol) VALUES
       ($1, 'concurrencia.a@unah.edu.hn', 'Concurrencia A', 'INGENIERO'),
       ($2, 'concurrencia.b@unah.edu.hn', 'Concurrencia B', 'INGENIERO'),
       ($3, 'concurrencia.estudiante@unah.hn', 'Concurrencia Estudiante', 'ESTUDIANTE')`,
    [IDS.docenteA, IDS.docenteB, IDS.estudiante],
  );
  await mig.query(
    `INSERT INTO estaciones (id, codigo, nombre, actualizado_en) VALUES
       ($1, 'DEMO-CONC-1', 'Concurrencia 1', now()), ($2, 'DEMO-CONC-2', 'Concurrencia 2', now()), ($3, 'DEMO-CONC-3', 'Concurrencia 3', now())`,
    [IDS.est1, IDS.est2, IDS.est3],
  );
  await mig.query(
    "INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES ($1, $2), ($3, $4), ($5, $6)",
    [IDS.labA, IDS.docenteA, IDS.labB, IDS.docenteB, IDS.labE, IDS.estudiante],
  );
  await mig.query("COMMIT");
}

/** Una conexión: abre transacción con la identidad del usuario, inserta el uso y confirma. */
async function intentarUso(c: Client, usuarioId: string, sesionLab: string, estacionId: string): Promise<string | null> {
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('lc.usuario_id', $1, true)", [usuarioId]);
    await c.query("INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id) VALUES (gen_random_uuid(), $1, $2, $3)", [sesionLab, estacionId, usuarioId]);
    await c.query("COMMIT");
    return null;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => undefined);
    return (e as { code?: string }).code ?? "error";
  }
}

async function contarUsos(mig: Client, campo: "estacion_id" | "usuario_id", valor: string) {
  await mig.query("BEGIN");
  await mig.query("SELECT set_config('lc.contexto', 'mantenimiento', true)");
  const r = await mig.query(`SELECT count(*)::int n FROM sesiones_uso WHERE ${campo} = $1 AND fin_en IS NULL`, [valor]);
  await mig.query("COMMIT");
  return r.rows[0].n as number;
}

async function main() {
  const mig = new Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
  const c1 = new Client({ connectionString: process.env.DATABASE_URL });
  const c2 = new Client({ connectionString: process.env.DATABASE_URL });
  await Promise.all([mig.connect(), c1.connect(), c2.connect()]);
  try {
    await limpiar(mig);
    await preparar(mig);

    // 1. Dos docentes eligen la misma estación al mismo tiempo
    const [a, b] = await Promise.all([
      intentarUso(c1, IDS.docenteA, IDS.labA, IDS.est1),
      intentarUso(c2, IDS.docenteB, IDS.labB, IDS.est1),
    ]);
    const exitos1 = [a, b].filter((x) => x === null).length;
    registrar("Misma estación al mismo tiempo: solo una solicitud tiene éxito", exitos1 === 1, `resultados=${JSON.stringify([a, b])}`);
    registrar("La solicitud rechazada falla por unicidad (23505)", [a, b].includes("23505"));
    registrar("La estación queda con un solo uso abierto", (await contarUsos(mig, "estacion_id", IDS.est1)) === 1);

    // 2. Un estudiante intenta dos estaciones al mismo tiempo (p. ej. doble toque o interfaz manipulada)
    const [x, y] = await Promise.all([
      intentarUso(c1, IDS.estudiante, IDS.labE, IDS.est2),
      intentarUso(c2, IDS.estudiante, IDS.labE, IDS.est3),
    ]);
    const exitos2 = [x, y].filter((r) => r === null).length;
    registrar("Estudiante con dos estaciones simultáneas: solo una se registra", exitos2 === 1, `resultados=${JSON.stringify([x, y])}`);
    registrar("La rechazada falla por la regla de una estación (23514)", [x, y].includes("23514"));
    registrar("El estudiante queda con un solo uso abierto", (await contarUsos(mig, "usuario_id", IDS.estudiante)) === 1);
  } finally {
    await limpiar(mig).catch(() => undefined);
    await Promise.all([mig.end(), c1.end(), c2.end()]);
  }

  for (const r of resultados) console.log(`${r.ok ? "PASA " : "FALLA"} | ${r.prueba}${r.detalle ? ` (${r.detalle})` : ""}`);
  const fallan = resultados.filter((r) => !r.ok).length;
  console.log(`\nTotal: ${resultados.length} · Pasan: ${resultados.length - fallan} · Fallan: ${fallan}`);
  process.exit(fallan ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});