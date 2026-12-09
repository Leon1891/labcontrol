/**
 * Pruebas de concurrencia del control de uso (ACC-05 y ACC-12).
 * Dos conexiones independientes intentan lo mismo AL MISMO TIEMPO (Promise.all):
 *  1. Dos personas, la misma estación      → solo una lo consigue (índice único parcial).
 *  2. Un estudiante, dos estaciones a la vez → solo una se registra (trigger con candado).
 *  3. Dos administradores guardan la distribución con la misma versión → solo uno lo consigue.
 *  4. Dos computadoras a la misma posición vacía al mismo tiempo → una falla por unicidad.
 *  5. Iniciar un uso mientras otro administrador mueve esa computadora → nunca queda incoherente.
 * El resultado es determinista: la base de datos serializa la operación, sin importar el orden.
 * Usa datos sintéticos propios (laboratorio, área y estaciones DEMO-CONC / concurrencia.*) y los
 * borra al terminar: no toca el laboratorio real ni su versión de distribución.
 *
 * Uso: npm run test:concurrencia   (requiere la base de datos levantada)
 */
import "dotenv/config";
import { Client } from "pg";
import { exigirBaseDePruebas } from "./solo-pruebas";

exigirBaseDePruebas();

const resultados: { prueba: string; ok: boolean; detalle: string }[] = [];
const registrar = (prueba: string, ok: boolean, detalle = "") => resultados.push({ prueba, ok, detalle });

const IDS = {
  docenteA: "00000000-0000-4000-9000-00000000000a",
  docenteB: "00000000-0000-4000-9000-00000000000b",
  estudiante: "00000000-0000-4000-9000-00000000000c",
  adminA: "00000000-0000-4000-9000-00000000000d",
  adminB: "00000000-0000-4000-9000-00000000000e",
  lab: "00000000-0000-4000-9000-0000000000f0",
  area: "00000000-0000-4000-9000-0000000000f1",
  pos: ["00000000-0000-4000-9000-0000000000f2", "00000000-0000-4000-9000-0000000000f3", "00000000-0000-4000-9000-0000000000f4", "00000000-0000-4000-9000-0000000000f5", "00000000-0000-4000-9000-0000000000f6", "00000000-0000-4000-9000-0000000000f7"],
  est4: "00000000-0000-4000-9000-000000000e04",
  est5: "00000000-0000-4000-9000-000000000e05",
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
  const usuarios = [IDS.docenteA, IDS.docenteB, IDS.estudiante, IDS.adminA, IDS.adminB];
  const estaciones = [IDS.est1, IDS.est2, IDS.est3, IDS.est4, IDS.est5];
  await mig.query("DELETE FROM sesiones_uso WHERE usuario_id = ANY($1::uuid[]) OR estacion_id = ANY($2::uuid[])", [usuarios, estaciones]);
  await mig.query("DELETE FROM sesiones_laboratorio WHERE usuario_id = ANY($1::uuid[])", [usuarios]);
  await mig.query("DELETE FROM ubicaciones_estaciones WHERE estacion_id = ANY($1::uuid[])", [estaciones]);
  await mig.query("DELETE FROM auditoria WHERE usuario_id = ANY($1::uuid[])", [usuarios]);
  await mig.query("DELETE FROM usuarios WHERE id = ANY($1::uuid[])", [usuarios]);
  await mig.query("DELETE FROM estaciones WHERE id = ANY($1::uuid[])", [estaciones]);
  await mig.query("DELETE FROM posiciones WHERE area_id = $1", [IDS.area]);
  await mig.query("DELETE FROM areas WHERE id = $1", [IDS.area]);
  await mig.query("DELETE FROM laboratorios WHERE id = $1", [IDS.lab]);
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
    `INSERT INTO usuarios (id, correo, nombre, rol) VALUES
       ($1, 'concurrencia.admin.a@unah.edu.hn', 'Concurrencia Admin A', 'ADMINISTRADOR'),
       ($2, 'concurrencia.admin.b@unah.edu.hn', 'Concurrencia Admin B', 'ADMINISTRADOR')`,
    [IDS.adminA, IDS.adminB],
  );
  // Laboratorio, área y posiciones sintéticas (no se altera el plano real).
  await mig.query("INSERT INTO laboratorios (id, codigo, nombre) VALUES ($1, 'DEMO-CONC', 'Laboratorio de prueba de concurrencia')", [IDS.lab]);
  await mig.query("INSERT INTO areas (id, laboratorio_id, codigo, nombre, categoria) VALUES ($1, $2, 'DEMO-CONC', 'Área de prueba', 'LABORATORIO')", [IDS.area, IDS.lab]);
  for (const [i, id] of IDS.pos.entries()) {
    await mig.query("INSERT INTO posiciones (id, area_id, codigo, pos_x, pos_y, orden) VALUES ($1, $2, $3, 0, 0, $4)", [id, IDS.area, `C${i + 1}`, i]);
  }
  await mig.query(
    `INSERT INTO estaciones (id, codigo, nombre, laboratorio_id, actualizado_en) VALUES
       ($1, 'DEMO-CONC-1', 'Concurrencia 1', $6, now()), ($2, 'DEMO-CONC-2', 'Concurrencia 2', $6, now()), ($3, 'DEMO-CONC-3', 'Concurrencia 3', $6, now()),
       ($4, 'DEMO-CONC-4', 'Concurrencia 4', $6, now()), ($5, 'DEMO-CONC-5', 'Concurrencia 5', $6, now())`,
    [IDS.est1, IDS.est2, IDS.est3, IDS.est4, IDS.est5, IDS.lab],
  );
  // Las estaciones 1–3 se ubican (requisito para iniciar un uso); 4 y 5 quedan sin ubicación.
  for (const [i, est] of [IDS.est1, IDS.est2, IDS.est3].entries()) {
    await mig.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento) VALUES (gen_random_uuid(), $1, $2, 'ASIGNACION')", [est, IDS.pos[i]]);
  }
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

/** Guarda una distribución como lo hace guardarDistribucion: versión optimista + mover. */
async function guardarComoAdmin(c: Client, adminId: string, version: number, estacionId: string, posicionId: string): Promise<"ok" | "conflicto" | string> {
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('lc.usuario_id', $1, true)", [adminId]);
    const r = await c.query("UPDATE laboratorios SET version_distribucion = version_distribucion + 1 WHERE id = $1 AND version_distribucion = $2", [IDS.lab, version]);
    if (r.rowCount !== 1) {
      await c.query("ROLLBACK");
      return "conflicto";
    }
    await c.query("SELECT pg_sleep(0.2)"); // amplía la ventana de carrera
    await c.query("UPDATE ubicaciones_estaciones SET hasta = now() WHERE estacion_id = $1 AND hasta IS NULL", [estacionId]);
    await c.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento, usuario_id) VALUES (gen_random_uuid(), $1, $2, 'TRASLADO', $3)", [estacionId, posicionId, adminId]);
    await c.query("COMMIT");
    return "ok";
  } catch (e) {
    await c.query("ROLLBACK").catch(() => undefined);
    return (e as { code?: string }).code ?? "error";
  }
}

/** Ubica sin control de versión (para probar la última barrera: el índice único parcial). */
async function ubicar(c: Client, adminId: string, estacionId: string, posicionId: string): Promise<string | null> {
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('lc.usuario_id', $1, true)", [adminId]);
    await c.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento, usuario_id) VALUES (gen_random_uuid(), $1, $2, 'ASIGNACION', $3)", [estacionId, posicionId, adminId]);
    await c.query("SELECT pg_sleep(0.2)");
    await c.query("COMMIT");
    return null;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => undefined);
    return (e as { code?: string }).code ?? "error";
  }
}

async function consultar<T>(mig: Client, sql: string, params: unknown[]): Promise<T[]> {
  await mig.query("BEGIN");
  await mig.query("SELECT set_config('lc.contexto', 'mantenimiento', true)");
  const r = await mig.query(sql, params);
  await mig.query("COMMIT");
  return r.rows as T[];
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

    // Se liberan los usos para las pruebas del mapa.
    await consultar(mig, "UPDATE sesiones_uso SET fin_en = now(), cerrada_por = 'ADMIN', motivo_cierre = 'Fin de prueba' WHERE estacion_id = ANY($1::uuid[]) AND fin_en IS NULL", [[IDS.est1, IDS.est2, IDS.est3]]);

    // 3. Dos administradores guardan la distribución a partir de la misma versión
    const [v0] = await consultar<{ v: number }>(mig, "SELECT version_distribucion AS v FROM laboratorios WHERE id = $1", [IDS.lab]);
    const [g1, g2] = await Promise.all([
      guardarComoAdmin(c1, IDS.adminA, v0.v, IDS.est1, IDS.pos[3]),
      guardarComoAdmin(c2, IDS.adminB, v0.v, IDS.est2, IDS.pos[3]),
    ]);
    registrar("Dos administradores a la vez: solo un guardado se aplica", [g1, g2].filter((x) => x === "ok").length === 1, `resultados=${JSON.stringify([g1, g2])}`);
    registrar("El otro recibe un conflicto de versión (sin pérdida silenciosa)", [g1, g2].includes("conflicto"));
    const [v1] = await consultar<{ v: number }>(mig, "SELECT version_distribucion AS v FROM laboratorios WHERE id = $1", [IDS.lab]);
    registrar("La versión avanza exactamente una vez", v1.v === v0.v + 1, `antes=${v0.v} después=${v1.v}`);
    const enPos3 = await consultar(mig, "SELECT 1 FROM ubicaciones_estaciones WHERE posicion_id = $1 AND hasta IS NULL", [IDS.pos[3]]);
    registrar("La posición disputada queda con una sola computadora", enPos3.length === 1, `filas=${enPos3.length}`);

    // 4. Dos computadoras sin ubicación a la misma posición vacía (sin control de versión)
    const [u1, u2] = await Promise.all([ubicar(c1, IDS.adminA, IDS.est4, IDS.pos[4]), ubicar(c2, IDS.adminB, IDS.est5, IDS.pos[4])]);
    registrar("Misma posición al mismo tiempo: una falla por unicidad (23505)", [u1, u2].filter((x) => x === null).length === 1 && [u1, u2].includes("23505"), `resultados=${JSON.stringify([u1, u2])}`);

    // 5. Un uso empieza mientras otro administrador mueve esa misma computadora
    const [actual] = await consultar<{ posicion_id: string }>(mig, "SELECT posicion_id FROM ubicaciones_estaciones WHERE estacion_id = $1 AND hasta IS NULL", [IDS.est3]);
    const [w1, w2] = await Promise.all([
      intentarUso(c1, IDS.docenteA, IDS.labA, IDS.est3),
      guardarComoAdmin(c2, IDS.adminA, v1.v, IDS.est3, IDS.pos[5]),
    ]);
    const [uso] = await consultar<{ posicion_id: string }>(mig, "SELECT posicion_id FROM sesiones_uso WHERE estacion_id = $1 AND fin_en IS NULL", [IDS.est3]);
    const [ahora] = await consultar<{ posicion_id: string }>(mig, "SELECT posicion_id FROM ubicaciones_estaciones WHERE estacion_id = $1 AND hasta IS NULL", [IDS.est3]);
    const coherente = w2 === "ok" ? !uso || uso.posicion_id === ahora.posicion_id : ahora.posicion_id === actual.posicion_id && (w1 !== null || uso?.posicion_id === actual.posicion_id);
    registrar("Uso y traslado simultáneos: la posición del uso coincide con la ubicación vigente", coherente, `uso=${w1 ?? "ok"} traslado=${w2}`);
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