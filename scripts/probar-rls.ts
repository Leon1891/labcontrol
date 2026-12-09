/**
 * Pruebas reales de Row Level Security.
 * Se conectan con los privilegios REALES de ejecución (labcontrol_app) y con el rol
 * propietario (labcontrol_migrator). Todo se ejecuta dentro de transacciones que se
 * revierten: no modifica datos.
 *
 * Uso: npm run test:rls
 */
import "dotenv/config";
import { Client } from "pg";
import { exigirBaseDePruebas } from "./solo-pruebas";

exigirBaseDePruebas();

type Resultado = { prueba: string; ok: boolean; detalle: string };
const resultados: Resultado[] = [];

function registrar(prueba: string, ok: boolean, detalle: string) {
  resultados.push({ prueba, ok, detalle });
}

async function ctx(c: Client, usuarioId: string, contexto = "") {
  await c.query("SELECT set_config('lc.usuario_id', $1, true), set_config('lc.contexto', $2, true)", [usuarioId, contexto]);
}

/** Ejecuta fn en una transacción con SAVEPOINT y devuelve el código de error SQL (o null). */
async function intentar(c: Client, fn: () => Promise<unknown>): Promise<string | null> {
  await c.query("SAVEPOINT p");
  try {
    await fn();
    await c.query("RELEASE SAVEPOINT p");
    return null;
  } catch (e) {
    await c.query("ROLLBACK TO SAVEPOINT p");
    return (e as { code?: string }).code ?? "ERROR";
  }
}

async function main() {
  const app = new Client({ connectionString: process.env.DATABASE_URL });
  const mig = new Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
  await app.connect();
  await mig.connect();

  // Identificadores de usuarios de demostración (lectura en contexto de mantenimiento)
  await mig.query("BEGIN");
  await mig.query("SELECT set_config('lc.contexto','mantenimiento',true)");
  const us = await mig.query<{ id: string; rol: string }>("SELECT id, rol FROM usuarios WHERE activo ORDER BY rol");
  await mig.query("ROLLBACK");
  const admin = us.rows.find((r) => r.rol === "ADMINISTRADOR")!.id;
  const ing = us.rows.find((r) => r.rol === "INGENIERO")!.id;

  // 1. Atributos del rol de ejecución
  const attrs = await app.query("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user");
  registrar("Rol de ejecución sin SUPERUSER ni BYPASSRLS", !attrs.rows[0].rolsuper && !attrs.rows[0].rolbypassrls,
    JSON.stringify(attrs.rows[0]));

  await app.query("BEGIN");
  // 2. Sin contexto: denegación por defecto
  let r = await app.query("SELECT count(*)::int n FROM estaciones");
  registrar("Sin contexto no se leen estaciones (denegación por defecto)", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  r = await app.query("SELECT count(*)::int n FROM usuarios");
  registrar("Sin contexto no se leen usuarios", r.rows[0].n === 0, `filas=${r.rows[0].n}`);

  // 3. Tabla técnica de Prisma
  let cod = await intentar(app, () => app.query("SELECT * FROM _prisma_migrations"));
  registrar("La aplicación no accede a _prisma_migrations", cod === "42501", `código=${cod}`);
  cod = await intentar(app, () => app.query("CREATE TABLE intrusa (id int)"));
  registrar("La aplicación no puede ejecutar DDL", cod === "42501", `código=${cod}`);

  // 4. Ingeniero
  await ctx(app, ing);
  r = await app.query("SELECT count(*)::int n FROM usuarios");
  registrar("Ingeniero solo ve su propio usuario", r.rows[0].n === 1, `filas=${r.rows[0].n}`);
  r = await app.query("SELECT count(*)::int n FROM estaciones");
  registrar("Ingeniero puede consultar estaciones", r.rows[0].n > 0, `filas=${r.rows[0].n}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO estaciones (id, codigo, nombre, actualizado_en) VALUES (gen_random_uuid(), 'EST-X', 'X', now())"));
  registrar("Ingeniero no puede registrar estaciones", cod === "42501", `código=${cod}`);
  r = await app.query("UPDATE estaciones SET nombre = 'alterado'");
  registrar("Ingeniero no puede modificar estaciones", r.rowCount === 0, `filas afectadas=${r.rowCount}`);
  r = await app.query("UPDATE componentes SET marca = 'alterado'");
  registrar("Ingeniero no puede modificar componentes", r.rowCount === 0, `filas afectadas=${r.rowCount}`);
  r = await app.query("UPDATE usuarios SET rol = 'ADMINISTRADOR' WHERE id = $1", [ing]);
  registrar("Ingeniero no puede elevar su propio rol", r.rowCount === 0, `filas afectadas=${r.rowCount}`);
  r = await app.query("SELECT count(*)::int n FROM auditoria");
  registrar("Ingeniero no consulta la auditoría", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  r = await app.query("SELECT count(*)::int n FROM codigos_otp");
  registrar("Ingeniero no consulta códigos OTP", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  cod = await intentar(app, () => app.query("INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES (gen_random_uuid(), $1)", [admin]));
  registrar("Ingeniero no registra entradas a nombre de otro usuario", cod === "42501", `código=${cod}`);
  cod = await intentar(app, () => app.query("DELETE FROM auditoria"));
  registrar("Nadie puede borrar la auditoría (sin privilegio DELETE)", cod === "42501", `código=${cod}`);

  // Variable de rol falsificada: no tiene efecto, el rol se deriva de la tabla usuarios
  await app.query("SELECT set_config('lc.rol', 'ADMINISTRADOR', true)");
  cod = await intentar(app, () =>
    app.query("INSERT INTO estaciones (id, codigo, nombre, actualizado_en) VALUES (gen_random_uuid(), 'EST-Y', 'Y', now())"));
  registrar("Un rol inyectado en el contexto no otorga permisos", cod === "42501", `código=${cod}`);

  // 5. Registros privados de otros usuarios
  await ctx(app, admin);
  // Independencia del estado actual: se cierran (dentro de esta transacción revertida)
  // las entradas y usos abiertos que existan.
  await app.query("UPDATE sesiones_uso SET fin_en = now(), cerrada_por = 'ADMIN', motivo_cierre = 'Preparación de la prueba' WHERE fin_en IS NULL");
  await app.query("UPDATE sesiones_laboratorio SET salida_en = now() WHERE salida_en IS NULL");
  await app.query("INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES ('00000000-0000-4000-8000-000000000001', $1)", [admin]);
  await ctx(app, ing);
    // Se cuenta solo la entrada creada por la prueba: el administrador puede tener entradas reales anteriores.
  r = await app.query("SELECT count(*)::int n FROM sesiones_laboratorio WHERE id = '00000000-0000-4000-8000-000000000001'");
    // ACC-08: matriz §4, "Historial completo y reportes: INGENIERO (lectura)".
  registrar("Ingeniero (personal) consulta el historial de entradas de otros usuarios", r.rows[0].n === 1, `filas=${r.rows[0].n}`);

  // 6. Ocupación simultánea
  const est = (await app.query("SELECT id FROM estaciones WHERE codigo = 'EST-21'")).rows[0].id as string;
  await app.query("INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES ('00000000-0000-4000-8000-000000000002', $1)", [ing]);
  await app.query("INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000002', $1, $2)", [est, ing]);
  await ctx(app, admin);
  cod = await intentar(app, () =>
    app.query("INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000001', $1, $2)", [est, admin]));
  registrar("Se impide ocupar simultáneamente una estación", cod === "23505", `código=${cod}`);

  // 7. Administrador
  r = await app.query("SELECT count(*)::int n FROM usuarios");
  registrar("Administrador consulta todos los usuarios", r.rows[0].n >= 2, `filas=${r.rows[0].n}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO estaciones (id, codigo, nombre, actualizado_en) VALUES (gen_random_uuid(), 'EST-PRUEBA-RLS', 'Prueba', now())"));
  registrar("Administrador puede registrar estaciones", cod === null, `código=${cod}`);
  r = await app.query("SELECT count(*)::int n FROM auditoria");
  registrar("Administrador consulta la auditoría", r.rows[0].n >= 1, `filas=${r.rows[0].n}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre) VALUES (gen_random_uuid(), 'alumno@unah.hn', 'Estudiante')"));
  registrar("Se rechaza un correo estudiantil @unah.hn (CHECK)", cod === "23514", `código=${cod}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre) VALUES (gen_random_uuid(), 'alguien@gmail.com', 'Externo')"));
  registrar("Se rechaza un correo externo (CHECK)", cod === "23514", `código=${cod}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre) VALUES (gen_random_uuid(), 'Docente@UNAH.edu.hn', 'Sin normalizar')"));
  registrar("Se rechaza un correo sin normalizar (CHECK)", cod === "23514", `código=${cod}`);
  // ACC-01: el dominio del correo depende del rol
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'demo.estudiante@unah.hn', 'Estudiante', 'ESTUDIANTE')"));
  registrar("Se acepta un ESTUDIANTE con correo estudiantil @unah.hn (CHECK)", cod === null, `código=${cod}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'otro.docente@unah.edu.hn', 'Docente', 'ESTUDIANTE')"));
  registrar("Se rechaza un ESTUDIANTE con correo docente (CHECK)", cod === "23514", `código=${cod}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'alumno@sub.unah.hn', 'Subdominio', 'ESTUDIANTE')"));
  registrar("Se rechaza un subdominio del correo estudiantil (CHECK)", cod === "23514", `código=${cod}`);
  cod = await intentar(app, () => app.query("UPDATE usuarios SET rol = 'ESTUDIANTE' WHERE id = $1", [ing]));
  registrar("Un docente no puede pasar a ESTUDIANTE sin correo estudiantil (CHECK)", cod === "23514", `código=${cod}`);

  // 8. Revocación inmediata
  await app.query("UPDATE usuarios SET activo = false WHERE id = $1", [ing]);
  await ctx(app, ing);
  r = await app.query("SELECT count(*)::int n FROM estaciones");
  registrar("Un usuario revocado pierde acceso inmediatamente", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  await app.query("ROLLBACK");

  // 9. El contexto no se transfiere entre transacciones de la misma conexión (pool)
  await app.query("BEGIN");
  await ctx(app, admin);
  await app.query("COMMIT");
  await app.query("BEGIN");
  r = await app.query("SELECT coalesce(current_setting('lc.usuario_id', true), '') v, (SELECT count(*)::int FROM usuarios) n");
  registrar("El contexto se descarta al finalizar la transacción", r.rows[0].v === "" && r.rows[0].n === 0, `valor='${r.rows[0].v}', usuarios=${r.rows[0].n}`);
  await app.query("ROLLBACK");

  // 10. Propietario de las tablas también sujeto a RLS (FORCE)
  await mig.query("BEGIN");
  r = await mig.query("SELECT count(*)::int n FROM usuarios");
  registrar("El propietario no omite las políticas (FORCE RLS)", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  await mig.query("ROLLBACK");

  // 11. Todas las tablas de negocio con RLS habilitado y forzado
  r = await app.query(`SELECT count(*)::int n FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> '_prisma_migrations'
       AND NOT (c.relrowsecurity AND c.relforcerowsecurity)`);
  registrar("Todas las tablas de negocio tienen RLS habilitado y forzado", r.rows[0].n === 0, `sin RLS=${r.rows[0].n}`);

    // 12. ACC-01: el ESTUDIANTE usa el mapa y registra su uso, pero no ve el inventario detallado
  await app.query("BEGIN");
  await ctx(app, admin);
  const estudiante = (await app.query(
    "INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'demo.estudiante@unah.hn', 'Estudiante', 'ESTUDIANTE') RETURNING id",
  )).rows[0].id as string;
  await ctx(app, ing);
  r = await app.query("SELECT count(*)::int n FROM componentes");
  registrar("El personal sigue consultando el inventario", r.rows[0].n > 0, `filas=${r.rows[0].n}`);
  await ctx(app, estudiante);
  r = await app.query("SELECT count(*)::int n FROM estaciones");
  registrar("Estudiante consulta las estaciones del mapa", r.rows[0].n > 0, `filas=${r.rows[0].n}`);
  for (const tabla of ["componentes", "asignaciones_componentes", "capturas_hardware", "mantenimientos"]) {
    r = await app.query(`SELECT count(*)::int n FROM ${tabla}`);
    registrar(`Estudiante no consulta ${tabla}`, r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  }
  r = await app.query("SELECT count(*)::int n FROM usuarios");
  registrar("Estudiante solo ve su propio usuario", r.rows[0].n === 1, `filas=${r.rows[0].n}`);
  r = await app.query("UPDATE usuarios SET rol = 'ADMINISTRADOR' WHERE id = $1", [estudiante]);
  registrar("Estudiante no puede cambiar su rol", r.rowCount === 0, `filas afectadas=${r.rowCount}`);
  cod = await intentar(app, () => app.query("INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES (gen_random_uuid(), $1)", [estudiante]));
  registrar("Estudiante registra su propia entrada", cod === null, `código=${cod}`);
  cod = await intentar(app, () => app.query("INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES (gen_random_uuid(), $1)", [ing]));
  registrar("Estudiante no registra entradas a nombre de otro", cod === "42501", `código=${cod}`);
  await app.query("ROLLBACK");
  
    // 13. ACC-03: el servidor crea estudiantes por el flujo QR, pero nunca personal
  await app.query("BEGIN");
  await ctx(app, "", "sistema");
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'nuevo.estudiante@unah.hn', 'Nuevo', 'ESTUDIANTE')"));
  registrar("El flujo QR (sistema) registra un ESTUDIANTE", cod === null, `código=${cod}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'intruso@unah.edu.hn', 'Intruso', 'INGENIERO')"));
  registrar("El flujo QR (sistema) no puede crear personal", cod === "42501", `código=${cod}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'jefe@unah.edu.hn', 'Jefe', 'ADMINISTRADOR')"));
  registrar("El flujo QR (sistema) no puede crear administradores", cod === "42501", `código=${cod}`);
    await app.query("ROLLBACK");

  // 14. ACC-05: una estación por estudiante, hora del servidor y supervisión del personal
  await app.query("BEGIN");
  await ctx(app, admin);
  await app.query("UPDATE sesiones_uso SET fin_en = now(), cerrada_por = 'ADMIN', motivo_cierre = 'Preparación de la prueba' WHERE fin_en IS NULL");
  await app.query("UPDATE sesiones_laboratorio SET salida_en = now() WHERE salida_en IS NULL");
  const alumno = (await app.query(
    "INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'alumno.uso@unah.hn', 'Alumno Uso', 'ESTUDIANTE') RETURNING id",
  )).rows[0].id as string;
  // Solo las computadoras ubicadas en el mapa admiten sesiones de uso (trigger completar_inicio_uso).
  const libres = (await app.query(
    "SELECT e.id FROM estaciones e JOIN ubicaciones_estaciones u ON u.estacion_id = e.id AND u.hasta IS NULL JOIN posiciones p ON p.id = u.posicion_id JOIN areas a ON a.id = p.area_id WHERE NOT e.es_externa AND a.categoria = 'LABORATORIO' ORDER BY e.codigo LIMIT 3",
  )).rows.map((x) => x.id as string);
  await ctx(app, alumno);
  await app.query("INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES ('00000000-0000-4000-8000-000000000003', $1)", [alumno]);
  const usoAlumno = (await app.query(
    "INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id, inicio_en) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000003', $1, $2, '2020-01-01') RETURNING id, inicio_en",
    [libres[0], alumno],
  )).rows[0];
  registrar("La hora de inicio la fija el servidor (se ignora la del cliente)", Date.now() - new Date(usoAlumno.inicio_en).getTime() < 60_000, String(usoAlumno.inicio_en));
  cod = await intentar(app, () =>
    app.query("INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000003', $1, $2)", [libres[1], alumno]));
  registrar("Un estudiante no puede usar dos estaciones a la vez (trigger)", cod === "23514", `código=${cod}`);
  r = await app.query("SELECT count(*)::int n FROM lc.nombres_usuarios(ARRAY[$1]::uuid[])", [ing]);
  registrar("Estudiante no obtiene nombres de otras personas", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  await ctx(app, ing);
  await app.query("INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES ('00000000-0000-4000-8000-000000000004', $1)", [ing]);
  await app.query("INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000004', $1, $2)", [libres[1], ing]);
  cod = await intentar(app, () =>
    app.query("INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000004', $1, $2)", [libres[2], ing]));
  registrar("El personal puede usar varias estaciones", cod === null, `código=${cod}`);
  r = await app.query("SELECT nombre FROM lc.nombres_usuarios(ARRAY[$1]::uuid[])", [alumno]);
  registrar("El personal ve el nombre de quien ocupa una estación (supervisión)", r.rows[0]?.nombre === "Alumno Uso", JSON.stringify(r.rows));
  cod = await intentar(app, () => app.query("UPDATE sesiones_uso SET fin_en = now() WHERE id = $1", [usoAlumno.id]));
  registrar("Un uso no puede cerrarse sin indicar cómo (CHECK)", cod === "23514", `código=${cod}`);
  cod = await intentar(app, () => app.query("UPDATE sesiones_uso SET fin_en = now(), cerrada_por = 'ADMIN' WHERE id = $1", [usoAlumno.id]));
  registrar("El cierre por el personal exige un motivo (CHECK)", cod === "23514", `código=${cod}`);
  r = await app.query("UPDATE sesiones_uso SET fin_en = now(), cerrada_por = 'ADMIN', motivo_cierre = 'Equipo necesario para clase' WHERE id = $1", [usoAlumno.id]);
  registrar("El ingeniero cierra con motivo la sesión de uso de otra persona", r.rowCount === 1, `filas afectadas=${r.rowCount}`);
  await ctx(app, alumno);
  r = await app.query("UPDATE sesiones_uso SET fin_en = now(), cerrada_por = 'USUARIO' WHERE usuario_id = $1 AND fin_en IS NULL", [ing]);
  registrar("Un estudiante no puede cerrar usos ajenos", r.rowCount === 0, `filas afectadas=${r.rowCount}`);
  await app.query("ROLLBACK");

    // 15. ACC-06: cierre automático de usos abandonados (datos sintéticos con fecha simulada)
  const ABANDONO = { usuario: "00000000-0000-4000-9000-0000000000d0", estacion: "00000000-0000-4000-9000-0000000000d1", lab: "00000000-0000-4000-9000-0000000000d2", uso: "00000000-0000-4000-9000-0000000000d3" };
  const limpiarAbandono = async () => {
    await mig.query("BEGIN");
    await mig.query("SELECT set_config('lc.contexto', 'mantenimiento', true)");
    await mig.query("DELETE FROM sesiones_uso WHERE usuario_id = $1", [ABANDONO.usuario]);
    await mig.query("DELETE FROM sesiones_laboratorio WHERE usuario_id = $1", [ABANDONO.usuario]);
    await mig.query("DELETE FROM usuarios WHERE id = $1", [ABANDONO.usuario]);
    await mig.query("DELETE FROM estaciones WHERE id = $1", [ABANDONO.estacion]);
    await mig.query("COMMIT");
  };
  await limpiarAbandono();
  await mig.query("BEGIN");
  await mig.query("SELECT set_config('lc.contexto', 'mantenimiento', true)");
  await mig.query("INSERT INTO usuarios (id, correo, nombre, rol) VALUES ($1, 'abandono.demo@unah.edu.hn', 'Abandono Demo', 'INGENIERO')", [ABANDONO.usuario]);
  await mig.query("INSERT INTO estaciones (id, codigo, nombre, actualizado_en) VALUES ($1, 'DEMO-ABANDONO', 'Abandono', now())", [ABANDONO.estacion]);
  await mig.query("INSERT INTO sesiones_laboratorio (id, usuario_id, entrada_en) VALUES ($1, $2, now() - interval '10 hours')", [ABANDONO.lab, ABANDONO.usuario]);
  await mig.query("INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id, inicio_en) VALUES ($1, $2, $3, $4, now() - interval '10 hours')", [ABANDONO.uso, ABANDONO.lab, ABANDONO.estacion, ABANDONO.usuario]);
  await mig.query("COMMIT");
  try {
    await app.query("BEGIN");
    await ctx(app, ing);
    cod = await intentar(app, () => app.query("SELECT lc.cerrar_usos_abandonados(8)"));
    registrar("Solo el sistema ejecuta el cierre automático", cod === "42501", `código=${cod}`);
    await ctx(app, "", "sistema");
    r = await app.query("SELECT lc.cerrar_usos_abandonados(8) AS n");
    registrar("Un uso de hace 10 h se cierra con el límite de 8 h", r.rows[0].n >= 1, `cerrados=${r.rows[0].n}`);
    r = await app.query("SELECT cerrada_por, round(extract(epoch FROM fin_en - inicio_en) / 3600) AS horas FROM sesiones_uso WHERE id = $1", [ABANDONO.uso]);
    registrar("Cierre AUTOMATICO con duración = límite (no crece por el abandono)", r.rows[0]?.cerrada_por === "AUTOMATICO" && Number(r.rows[0]?.horas) === 8, JSON.stringify(r.rows[0]));
    r = await app.query("SELECT salida_en IS NOT NULL AS cerrada FROM sesiones_laboratorio WHERE id = $1", [ABANDONO.lab]);
    registrar("La entrada abandonada también se cierra", r.rows[0]?.cerrada === true, `cerrada=${r.rows[0]?.cerrada}`);
    await app.query("ROLLBACK");
  } finally {
    await limpiarAbandono();
  }

    // 16. ACC-08: el estudiante solo ve su propio historial
  await app.query("BEGIN");
  await ctx(app, admin);
  const alumnoHist = (await app.query(
    "INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'alumno.historial@unah.hn', 'Alumno Historial', 'ESTUDIANTE') RETURNING id",
  )).rows[0].id as string;
  await ctx(app, alumnoHist);
  r = await app.query("SELECT count(*)::int n FROM sesiones_laboratorio WHERE usuario_id <> $1", [alumnoHist]);
  registrar("Estudiante no ve entradas de otras personas", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  r = await app.query("SELECT count(*)::int n FROM sesiones_uso WHERE usuario_id <> $1 AND fin_en IS NOT NULL", [alumnoHist]);
  registrar("Estudiante no ve usos terminados de otras personas", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  await app.query("ROLLBACK");

  // 17. Mapa dinámico: posiciones, ubicaciones e integridad de la distribución
  await app.query("BEGIN");
  await ctx(app, admin);
  const estudianteMapa = (await app.query(
    "INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'alumno.mapa@unah.hn', 'Alumno Mapa', 'ESTUDIANTE') RETURNING id",
  )).rows[0].id as string;
  const ubicada = (await app.query(
    "SELECT u.estacion_id, u.posicion_id FROM ubicaciones_estaciones u JOIN posiciones p ON p.id = u.posicion_id JOIN areas a ON a.id = p.area_id WHERE u.hasta IS NULL AND a.categoria = 'LABORATORIO' LIMIT 2",
  )).rows as { estacion_id: string; posicion_id: string }[];
  const vacia = (await app.query(
    "SELECT p.id FROM posiciones p JOIN areas a ON a.id = p.area_id WHERE a.categoria = 'LABORATORIO' AND p.activa AND NOT EXISTS (SELECT 1 FROM ubicaciones_estaciones u WHERE u.posicion_id = p.id AND u.hasta IS NULL) LIMIT 1",
  )).rows[0]?.id as string | undefined;
  const practica = (await app.query("SELECT p.id FROM posiciones p JOIN areas a ON a.id = p.area_id WHERE a.categoria = 'PRACTICAS' LIMIT 1")).rows[0]?.id as string;
  // Equipo de laboratorio sin ubicación (creado en la transacción, se revierte).
  const suelta = (await app.query(
    "INSERT INTO estaciones (id, codigo, nombre, laboratorio_id, actualizado_en) SELECT gen_random_uuid(), 'EST-SIN-UBICAR', 'Sin ubicar', id, now() FROM laboratorios ORDER BY creado_en LIMIT 1 RETURNING id",
  )).rows[0].id as string;

  cod = await intentar(app, () => app.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento) VALUES (gen_random_uuid(), $1, $2, 'ASIGNACION')", [suelta, ubicada[0].posicion_id]));
  registrar("Una posición no admite dos computadoras (índice único parcial)", cod === "23505", `código=${cod}`);
  cod = await intentar(app, () => app.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento) VALUES (gen_random_uuid(), $1, $2, 'ASIGNACION')", [ubicada[0].estacion_id, vacia]));
  registrar("Una computadora no puede estar en dos posiciones (índice único parcial)", cod === "23505", `código=${cod}`);
  cod = await intentar(app, () => app.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento) VALUES (gen_random_uuid(), $1, $2, 'ASIGNACION')", [suelta, practica]));
  registrar("Una computadora del laboratorio no entra al área de prácticas (trigger)", cod === "23514" || cod === "P0001", `código=${cod}`);
  cod = await intentar(app, () => app.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento) VALUES (gen_random_uuid(), $1, $2, 'ASIGNACION')", [suelta, vacia]));
  registrar("El administrador ubica una computadora en una posición vacía", cod === null, `código=${cod}`);

  await ctx(app, ing);
  r = await app.query("SELECT count(*)::int n FROM posiciones");
  registrar("El ingeniero consulta las posiciones del plano", r.rows[0].n > 0, `filas=${r.rows[0].n}`);
  cod = await intentar(app, () => app.query("UPDATE ubicaciones_estaciones SET hasta = now() WHERE hasta IS NULL"));
  r = await app.query("SELECT count(*)::int n FROM ubicaciones_estaciones WHERE hasta IS NULL");
  registrar("El ingeniero no puede modificar la distribución", cod === "42501" || r.rows[0].n > 0, `código=${cod} vigentes=${r.rows[0].n}`);
  cod = await intentar(app, () => app.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento) VALUES (gen_random_uuid(), $1, $2, 'TRASLADO')", [ubicada[1].estacion_id, vacia]));
  registrar("El ingeniero no puede crear ubicaciones", cod === "42501", `código=${cod}`);
  cod = await intentar(app, () => app.query("INSERT INTO importaciones_inventario (id, archivo_nombre, archivo_sha256, resumen, informe) VALUES (gen_random_uuid(), 'x', 'x', '{}', '{}')"));
  registrar("El ingeniero no puede registrar importaciones de inventario", cod === "42501", `código=${cod}`);

  await ctx(app, estudianteMapa);
  r = await app.query("SELECT count(*)::int n FROM posiciones");
  registrar("El estudiante ve las posiciones del plano (mapa de disponibilidad)", r.rows[0].n > 0, `filas=${r.rows[0].n}`);
  r = await app.query("SELECT count(*)::int n FROM mobiliario");
  registrar("El estudiante no ve el mobiliario", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  await app.query("INSERT INTO sesiones_laboratorio (id, usuario_id) VALUES ('00000000-0000-4000-8000-000000000017', $1)", [estudianteMapa]);
  await app.query("SAVEPOINT q");
  await ctx(app, admin);
  await app.query("UPDATE ubicaciones_estaciones SET hasta = now() WHERE estacion_id = $1 AND hasta IS NULL", [suelta]);
  await ctx(app, estudianteMapa);
  cod = await intentar(app, () => app.query("INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000017', $1, $2)", [suelta, estudianteMapa]));
  registrar("No se inicia uso en una computadora sin ubicación (trigger)", cod === "23514", `código=${cod}`);
  await app.query("ROLLBACK TO SAVEPOINT q");
  const uso = (await app.query(
    "INSERT INTO sesiones_uso (id, sesion_laboratorio_id, estacion_id, usuario_id) VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000017', $1, $2) RETURNING posicion_id",
    [suelta, estudianteMapa],
  )).rows[0];
  registrar("El uso guarda la posición de la computadora en ese momento", uso?.posicion_id === vacia, `posición=${uso?.posicion_id}`);
  await ctx(app, admin);
  await app.query("UPDATE ubicaciones_estaciones SET hasta = now() WHERE estacion_id = $1 AND hasta IS NULL", [suelta]);
  cod = await intentar(app, () => app.query("INSERT INTO ubicaciones_estaciones (id, estacion_id, posicion_id, movimiento) VALUES (gen_random_uuid(), $1, $2, 'TRASLADO')", [suelta, vacia]));
  registrar("No se mueve una computadora con una sesión de uso abierta (trigger)", cod === "23514" || cod === "P0001", `código=${cod}`);
  // Integridad del historial: el uso conserva posición, responsable e inicio.
  await ctx(app, estudianteMapa);
  cod = await intentar(app, () => app.query("UPDATE sesiones_uso SET posicion_id = NULL WHERE usuario_id = $1 AND fin_en IS NULL", [estudianteMapa]));
  registrar("La posición registrada en un uso no se puede alterar (trigger)", cod === "23514", `código=${cod}`);
  cod = await intentar(app, () => app.query("UPDATE sesiones_uso SET inicio_en = now() - interval '1 hour' WHERE usuario_id = $1 AND fin_en IS NULL", [estudianteMapa]));
  registrar("La hora de inicio de un uso no se puede alterar (trigger)", cod === "23514", `código=${cod}`);
  r = await app.query("UPDATE sesiones_uso SET fin_en = now(), cerrada_por = 'USUARIO', observaciones = 'Teclado lento' WHERE usuario_id = $1 AND fin_en IS NULL", [estudianteMapa]);
  registrar("El estudiante libera su computadora con observaciones", r.rowCount === 1, `filas afectadas=${r.rowCount}`);
  cod = await intentar(app, () => app.query("UPDATE sesiones_uso SET fin_en = now() + interval '1 hour' WHERE usuario_id = $1", [estudianteMapa]));
  registrar("Un uso cerrado no cambia su hora de fin (trigger)", cod === "23514", `código=${cod}`);
  await app.query("ROLLBACK");

  // 18. Incidencias: el personal las atiende y resuelve; los estudiantes solo reportan
  await app.query("BEGIN");
  await ctx(app, admin);
  const alumnoInc = (await app.query(
    "INSERT INTO usuarios (id, correo, nombre, rol) VALUES (gen_random_uuid(), 'alumno.incidencia@unah.hn', 'Alumno Incidencia', 'ESTUDIANTE') RETURNING id",
  )).rows[0].id as string;
  const estInc = (await app.query("SELECT id FROM estaciones WHERE NOT es_externa ORDER BY codigo LIMIT 1")).rows[0].id as string;
  await ctx(app, alumnoInc);
  const inc = (await app.query("INSERT INTO incidencias (id, estacion_id, reportada_por_id, descripcion) VALUES (gen_random_uuid(), $1, $2, 'No enciende el monitor') RETURNING id", [estInc, alumnoInc])).rows[0].id as string;
  registrar("El estudiante reporta una falla", Boolean(inc), `id=${inc}`);
  r = await app.query("UPDATE incidencias SET estado = 'RESUELTA' WHERE id = $1", [inc]);
  registrar("El estudiante no puede cambiar el estado de una incidencia", r.rowCount === 0, `filas afectadas=${r.rowCount}`);
  await ctx(app, ing);
  r = await app.query("UPDATE incidencias SET estado = 'EN_PROCESO' WHERE id = $1", [inc]);
  registrar("El ingeniero marca la incidencia en proceso", r.rowCount === 1, `filas afectadas=${r.rowCount}`);
  cod = await intentar(app, () => app.query("INSERT INTO mantenimientos (id, estacion_id, incidencia_id, realizado_por_id, descripcion) VALUES (gen_random_uuid(), $1, $2, $3, 'Atención iniciada')", [estInc, inc, ing]));
  registrar("El ingeniero registra la atención (mantenimiento)", cod === null, `código=${cod}`);
  r = await app.query("UPDATE mantenimientos SET fin_en = now() WHERE incidencia_id = $1 AND fin_en IS NULL", [inc]);
  registrar("El ingeniero cierra la atención abierta", r.rowCount === 1, `filas afectadas=${r.rowCount}`);
  r = await app.query("UPDATE mantenimientos SET descripcion = 'alterado' WHERE incidencia_id = $1", [inc]);
  registrar("El ingeniero no altera mantenimientos ya cerrados", r.rowCount === 0, `filas afectadas=${r.rowCount}`);
  r = await app.query("UPDATE incidencias SET estado = 'RESUELTA', resuelta_en = now(), solucion = 'Cable de video reemplazado' WHERE id = $1", [inc]);
  registrar("El ingeniero resuelve la incidencia con su solución", r.rowCount === 1, `filas afectadas=${r.rowCount}`);
  cod = await intentar(app, () => app.query("INSERT INTO mantenimientos (id, estacion_id, realizado_por_id, descripcion) VALUES (gen_random_uuid(), $1, $2, 'Suplantado')", [estInc, admin]));
  registrar("Nadie registra mantenimientos a nombre de otra persona", cod === "42501", `código=${cod}`);
  await app.query("ROLLBACK");

  // 19. Revisión del PR #34: el registro pendiente guarda el código con el correo, sin crear la cuenta
  await app.query("BEGIN");
  await ctx(app, "", "sistema");
  cod = await intentar(app, () =>
    app.query("INSERT INTO codigos_otp (id, correo, codigo_hmac, expira_en) VALUES (gen_random_uuid(), 'nuevo.registro@unah.hn', repeat('a', 64), now() + interval '5 minutes')"));
  registrar("Un registro pendiente guarda el código sin crear la cuenta", cod === null, `código=${cod}`);
  r = await app.query("SELECT count(*)::int n FROM usuarios WHERE correo = 'nuevo.registro@unah.hn'");
  registrar("La cuenta del estudiante no existe antes de verificar", r.rows[0].n === 0, `filas=${r.rows[0].n}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO codigos_otp (id, codigo_hmac, expira_en) VALUES (gen_random_uuid(), repeat('a', 64), now() + interval '5 minutes')"));
  registrar("Un código sin cuenta ni correo se rechaza (CHECK)", cod === "23514", `código=${cod}`);
  cod = await intentar(app, () =>
    app.query("INSERT INTO codigos_otp (id, correo, codigo_hmac, expira_en) VALUES (gen_random_uuid(), 'docente@unah.edu.hn', repeat('a', 64), now() + interval '5 minutes')"));
  registrar("Un registro pendiente solo acepta correo estudiantil (CHECK)", cod === "23514", `código=${cod}`);
  await app.query("ROLLBACK");

  await app.end();
  await mig.end();

  const fallidas = resultados.filter((x) => !x.ok).length;
  for (const x of resultados) console.log(`${x.ok ? "PASA " : "FALLA"} | ${x.prueba} (${x.detalle})`);
  console.log(`\nTotal: ${resultados.length} · Pasan: ${resultados.length - fallidas} · Fallan: ${fallidas}`);
  if (fallidas > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => setTimeout(() => process.exit(), 100));
