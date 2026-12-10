/**
 * Escenarios de aceptación de LabControl (los 20 del plan de verificación).
 * Ejecuta el MISMO código de la aplicación (importador y aplicarDistribucion) con los roles
 * reales de PostgreSQL (labcontrol_app con RLS y labcontrol_migrator para la importación).
 *
 * Seguridad: SOLO se ejecuta contra una base de datos de PRUEBAS (nombre con "prueba"); se
 * niega a correr sobre la base de desarrollo o producción. Crea un equipo propio por corrida
 * (ESC-xxxx) y al final devuelve el mapa a como estaba.
 *
 * Uso:
 *   npm run test:escenarios                     → libro sintético generado en memoria
 *   npm run test:escenarios -- <ruta.xlsx>      → libro indicado (p. ej. el inventario real,
 *                                                 solo en un entorno autorizado)
 * Escenario 20 (teléfono): se verifica en el navegador; el script lo informa como manual.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { leerLibro } from "../src/lib/importacion/xlsx";
import { analizarInventario, HOJAS } from "../src/lib/importacion/inventario";
import { aplicarImportacion, sha256 } from "../src/lib/importacion/aplicar";
import { calcularMovimientos } from "../src/lib/distribucion";
import { aplicarDistribucion, ErrorDistribucion } from "../src/lib/distribucion-servidor";
import { xlsxSintetico } from "../tests/utilidades/xlsx-sintetico";

type Tx = Prisma.TransactionClient;
type Resultado = { n: number; nombre: string; estado: "PASA" | "FALLA" | "MANUAL"; detalle: string };
const resultados: Resultado[] = [];
const registrar = (n: number, nombre: string, ok: boolean, detalle = "") => resultados.push({ n, nombre, estado: ok ? "PASA" : "FALLA", detalle });

function baseDe(url: string | undefined) {
  try {
    return new URL(url ?? "").pathname.replace(/^\//, "");
  } catch {
    return "";
  }
}

const URL_APP = process.env.DATABASE_URL;
const URL_MIG = process.env.MIGRATION_DATABASE_URL;
if (!/prueba/i.test(baseDe(URL_APP)) || !/prueba/i.test(baseDe(URL_MIG))) {
  console.error("Este script solo se ejecuta contra una base de datos de PRUEBAS (su nombre debe contener «prueba»).");
  process.exit(2);
}

const app = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_APP! }) });
const mig = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_MIG! }) });

/** Transacción con la identidad de una persona (RLS real del rol de ejecución). */
function como<T>(usuarioId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return app.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('lc.usuario_id', ${usuarioId}, true), set_config('lc.contexto', '', true)`;
    return fn(tx);
  });
}
/** Transacción de mantenimiento (importación y preparación de datos). */
function mantenimiento<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return mig.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('lc.contexto', 'mantenimiento', true)`;
      return fn(tx);
    },
    { timeout: 120_000 },
  );
}
/** Devuelve el código SQL/Prisma del error o null si la operación tuvo éxito. */
async function falla(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (e instanceof ErrorDistribucion) return e.conflicto ? "CONFLICTO" : "NEGOCIO";
    const t = `${(e as Error).message} ${JSON.stringify((e as { meta?: unknown }).meta ?? "")}`;
    return /23505|Unique constraint/i.test(t) ? "23505" : /42501|permission denied|row-level security/i.test(t) ? "42501" : /23514|check_violation|ZONA_NO_PERMITIDA|EQUIPO_EN_USO/i.test(t) ? "23514" : "ERROR";
  }
}

async function distribucion(usuarioId: string) {
  return como(usuarioId, async (tx) => {
    const lab = await tx.laboratorio.findFirstOrThrow({ orderBy: { creadoEn: "asc" }, select: { id: true, versionDistribucion: true } });
    const posiciones = await tx.posicion.findMany({ where: { activa: true, area: { laboratorioId: lab.id } }, select: { id: true, codigo: true, area: { select: { categoria: true } } } });
    const vigentes = await tx.ubicacionEstacion.findMany({ where: { hasta: null }, select: { estacionId: true, posicionId: true } });
    return { lab, posiciones, vigentes };
  });
}

/** Equipos retirados temporalmente del mapa para liberar posiciones (se restauran al final). */
const apartados: { estacionId: string; posicionId: string }[] = [];

async function main() {
  const ruta = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const libro = ruta
    ? readFileSync(ruta)
    : xlsxSintetico([
        {
          nombre: HOJAS.inventario,
          filas: [
            ["N° caja", "Código de caja", "CPU", "Teclado", "Mouse", "Cable 1", "Cable 2", "Cable 3", "Cable 4", "Cable de poder", "Monitor", "Observaciones", "Fila origen"],
            ["91", "Z-000191", "Z-000191", "KB-91", "MS-91", "", "", "", "", "PW-91", "", "", "1"],
            ["92", "Z-000192", "Z-000192", "KB-92", "MS-92", "HDMI-92", "", "", "", "PW-92", "", "", "2"],
          ],
        },
        {
          nombre: HOJAS.practicas,
          filas: [
            ["ID LabControl", "Equipo original", "CPU", "Monitor", "Teclado", "Mouse", "Categoría", "Área en mapa", "Cables y poder", "Observaciones"],
            ["PR-01", "Equipo A", "INV. Z - 99001", "", "TK-1", "MS-1", "Prácticas", "Prácticas", "", ""],
          ],
        },
        { nombre: HOJAS.sillas, filas: [["N° original", "Código de silla", "Fila origen"], ["1", "Z-59001", "1"]] },
      ]);
  const archivo = ruta ? path.basename(ruta) : "libro-sintetico.xlsx";
  const analisis = analizarInventario(leerLibro(libro));

  const usuarios = await mantenimiento((tx) => tx.usuario.findMany({ where: { activo: true }, select: { id: true, rol: true } }));
  const admin = usuarios.find((u) => u.rol === "ADMINISTRADOR")!.id;
  const ing = usuarios.find((u) => u.rol === "INGENIERO")!.id;
  const estudiante = await mantenimiento(async (tx) =>
    (await tx.usuario.upsert({ where: { correo: "escenarios.estudiante@unah.hn" }, update: { activo: true }, create: { correo: "escenarios.estudiante@unah.hn", nombre: "Estudiante Escenarios", rol: "ESTUDIANTE" }, select: { id: true } })).id,
  );
  // Las sesiones abiertas de corridas anteriores no deben interferir.
  await mantenimiento(async (tx) => {
    await tx.sesionUso.updateMany({ where: { usuarioId: { in: [estudiante, ing] }, finEn: null }, data: { finEn: new Date(), cerradaPor: "ADMIN", motivoCierre: "Preparación de escenarios" } });
    await tx.sesionLaboratorio.updateMany({ where: { usuarioId: { in: [estudiante, ing] }, salidaEn: null }, data: { salidaEn: new Date() } });
  });

  // 1. Importar el inventario
  const opciones = { archivoNombre: archivo, archivoSha256: sha256(libro), usuarioId: admin };
  const r1 = await mantenimiento((tx) => aplicarImportacion(tx, analisis, opciones));
  const codigos = analisis.equipos.map((e) => e.codigo);
  const existentes = await mantenimiento((tx) => tx.estacion.count({ where: { codigo: { in: codigos } } }));
  registrar(1, "Importar el inventario", analisis.resumen.errores === 0 && existentes === codigos.length, `equipos=${existentes}/${codigos.length} · creados=${r1.conteo.equipo.creado} · componentes=${analisis.resumen.componentes}`);

  // 2. Volver a importar sin duplicar
  const r2 = await mantenimiento((tx) => aplicarImportacion(tx, analisis, opciones));
  const creados2 = r2.conteo.equipo.creado + r2.conteo.componente.creado + r2.conteo.mobiliario.creado;
  const existentes2 = await mantenimiento((tx) => tx.estacion.count({ where: { codigo: { in: codigos } } }));
  registrar(2, "Volver a importar sin duplicar", creados2 === 0 && existentes2 === codigos.length, `creados en la segunda importación=${creados2}`);

  // 3. Consultar una computadora y todos sus componentes
  const plan = analisis.equipos.find((e) => e.categoria === "LABORATORIO")!;
  const ficha = await como(ing, (tx) =>
    tx.estacion.findUniqueOrThrow({ where: { codigo: plan.codigo }, select: { codigoPatrimonial: true, asignaciones: { where: { retiradoEn: null }, select: { componente: { select: { claveImportacion: true } } } } } }),
  );
  const claves = new Set(ficha.asignaciones.map((a) => a.componente.claveImportacion));
  registrar(3, "Consultar una computadora y todos sus componentes", plan.componentes.every((c) => claves.has(c.clave)), `${plan.codigo}: ${ficha.asignaciones.length} componentes`);

  // 4. Incorporar una computadora sin ubicación
  const codigo = `ESC-${Date.now().toString(36).toUpperCase()}`;
  const nueva = await como(admin, async (tx) => {
    const lab = await tx.laboratorio.findFirstOrThrow({ orderBy: { creadoEn: "asc" }, select: { id: true } });
    return tx.estacion.create({ data: { codigo, nombre: `Escenario ${codigo}`, laboratorioId: lab.id }, select: { id: true } });
  });
  const ubic4 = await como(ing, (tx) => tx.ubicacionEstacion.count({ where: { estacionId: nueva.id, hasta: null } }));
  registrar(4, "Incorporar una computadora sin ubicación", ubic4 === 0, `${codigo} sin ubicación vigente`);

  // 5–8. Asignar, trasladar, intercambiar y guardar
  let d = await distribucion(admin);
  // Si el plano está lleno, se retiran temporalmente dos equipos de demostración (se restauran al final).
  const posLab0 = new Set(d.posiciones.filter((p) => p.area.categoria === "LABORATORIO").map((p) => p.id));
  if (d.posiciones.filter((p) => posLab0.has(p.id) && !d.vigentes.some((v) => v.posicionId === p.id)).length < 2) {
    const demo = await como(admin, (tx) => tx.estacion.findMany({ where: { esSintetica: true, sesionesUso: { none: { finEn: null } } }, select: { id: true } }));
    const ids = new Set(demo.map((x) => x.id));
    apartados.push(...d.vigentes.filter((v) => ids.has(v.estacionId) && posLab0.has(v.posicionId)).slice(0, 2));
    await como(admin, (tx) => aplicarDistribucion(tx, admin, d.lab.versionDistribucion, apartados.map((a) => ({ estacionId: a.estacionId, posicionId: null }))));
    d = await distribucion(admin);
  }
  const ocupadas = new Set(d.vigentes.map((v) => v.posicionId));
  const libres = d.posiciones.filter((p) => p.area.categoria === "LABORATORIO" && !ocupadas.has(p.id));
  const version0 = d.lab.versionDistribucion;
  if (libres.length < 2) throw new Error("Se necesitan al menos dos posiciones libres en la base de pruebas.");
  const [p1, p2] = libres;
  const r5 = await como(admin, (tx) => aplicarDistribucion(tx, admin, version0, [{ estacionId: nueva.id, posicionId: p1.id }]));
  registrar(5, "Asignarla a una posición disponible", r5.movimientos[0]?.tipo === "ASIGNACION", `posición ${p1.codigo}`);
  const r6 = await como(admin, (tx) => aplicarDistribucion(tx, admin, r5.version, [{ estacionId: nueva.id, posicionId: p2.id }]));
  registrar(6, "Trasladarla a otra posición", r6.movimientos[0]?.tipo === "TRASLADO", `${p1.codigo} → ${p2.codigo}`);
  d = await distribucion(admin);
  const enUso = new Set((await como(admin, (tx) => tx.sesionUso.findMany({ where: { finEn: null }, select: { estacionId: true } }))).map((x) => x.estacionId));
  const posLab = new Set(d.posiciones.filter((p) => p.area.categoria === "LABORATORIO").map((p) => p.id));
  const pareja = d.vigentes.find((v) => v.estacionId !== nueva.id && posLab.has(v.posicionId) && !enUso.has(v.estacionId))!;
  const r7 = await como(admin, (tx) =>
    aplicarDistribucion(tx, admin, r6.version, [
      { estacionId: nueva.id, posicionId: pareja.posicionId },
      { estacionId: pareja.estacionId, posicionId: p2.id },
    ]),
  );
  registrar(7, "Intercambiar dos computadoras", r7.movimientos.length === 2 && r7.movimientos.every((m) => m.tipo === "INTERCAMBIO"), "intercambio atómico en una transacción");
  const audit = await como(admin, (tx) => tx.auditoria.count({ where: { accion: "EQUIPO_REUBICADO", entidadId: nueva.id } }));
  const version8 = (await distribucion(admin)).lab.versionDistribucion;
  registrar(8, "Guardar la distribución", version8 === version0 + 3 && audit === 3, `versión ${version0} → ${version8} · auditoría=${audit}`);

  // 9. Actualizar la página: otra conexión y otro usuario ven la distribución guardada
  const vista = await como(ing, (tx) => tx.ubicacionEstacion.findFirst({ where: { estacionId: nueva.id, hasta: null }, select: { posicionId: true } }));
  registrar(9, "La distribución se conserva al recargar", vista?.posicionId === pareja.posicionId, "consultada desde una sesión nueva del ingeniero");

  // 10. Historial de la computadora
  const hist = await como(ing, (tx) => tx.ubicacionEstacion.findMany({ where: { estacionId: nueva.id }, orderBy: { desde: "asc" }, select: { movimiento: true, hasta: true } }));
  registrar(
    10,
    "Historial de la computadora después de moverla",
    hist.map((h) => h.movimiento).join(",") === "ASIGNACION,TRASLADO,INTERCAMBIO" && hist.filter((h) => !h.hasta).length === 1,
    hist.map((h) => h.movimiento).join(" → "),
  );

  // 11. Usuarios no autorizados no modifican el mapa
  const v11 = (await distribucion(admin)).lab.versionDistribucion;
  const e11a = await falla(() => como(ing, (tx) => aplicarDistribucion(tx, ing, v11, [{ estacionId: nueva.id, posicionId: p1.id }])));
  const e11b = await falla(() => como(estudiante, (tx) => tx.ubicacionEstacion.create({ data: { estacionId: nueva.id, posicionId: p1.id, movimiento: "TRASLADO" } })));
  const sigue = await como(ing, (tx) => tx.ubicacionEstacion.findFirst({ where: { estacionId: nueva.id, hasta: null }, select: { posicionId: true } }));
  registrar(11, "Impedir que usuarios no autorizados modifiquen el mapa", e11a !== null && e11b !== null && sigue?.posicionId === pareja.posicionId, `ingeniero=${e11a} · estudiante=${e11b}`);

  // 12. Posiciones duplicadas
  const actual = new Map((await distribucion(admin)).vigentes.map((v) => [v.estacionId, v.posicionId as string | null]));
  const calc = calcularMovimientos(actual, [{ estacionId: pareja.estacionId, posicionId: pareja.posicionId }]);
  const e12 = await falla(() => como(admin, (tx) => tx.ubicacionEstacion.create({ data: { estacionId: pareja.estacionId, posicionId: pareja.posicionId, movimiento: "TRASLADO" } })));
  registrar(12, "Impedir posiciones duplicadas", !calc.ok && e12 === "23505", `validación=${calc.ok ? "aceptó" : "rechazó"} · base de datos=${e12}`);

  // 13. Computadora con datos pendientes
  const pendientes = await como(ing, (tx) =>
    tx.estacion.findMany({ where: { asignaciones: { some: { retiradoEn: null, componente: { pendiente: true } } } }, select: { codigo: true } }),
  );
  const esperados = analisis.equipos.filter((e) => e.componentes.some((c) => c.pendiente)).length;
  registrar(13, "Gestionar una computadora con datos pendientes", pendientes.length >= esperados && esperados > 0, `${pendientes.length} equipos con pendientes (el libro marca ${esperados})`);

  // 14. Registrar un ingreso y una sesión de uso
  await como(ing, (tx) => tx.sesionLaboratorio.create({ data: { usuarioId: ing } }));
  const lab14 = await como(estudiante, (tx) => tx.sesionLaboratorio.create({ data: { usuarioId: estudiante }, select: { id: true } }));
  const uso = await como(estudiante, (tx) =>
    tx.sesionUso.create({ data: { sesionLaboratorioId: lab14.id, estacionId: nueva.id, usuarioId: estudiante }, select: { id: true, posicionId: true, responsableId: true } }),
  );
  registrar(14, "Registrar un ingreso y una sesión de uso", uso.posicionId === pareja.posicionId && uso.responsableId !== null, "posición y docente responsable guardados al iniciar");

  // 15. Finalizar la sesión
  const fin = await como(estudiante, (tx) =>
    tx.sesionUso.updateMany({ where: { id: uso.id, usuarioId: estudiante, finEn: null }, data: { finEn: new Date(), cerradaPor: "USUARIO", observaciones: "Escenario 15" } }),
  );
  await como(estudiante, (tx) => tx.sesionLaboratorio.updateMany({ where: { id: lab14.id }, data: { salidaEn: new Date() } }));
  await como(ing, (tx) => tx.sesionLaboratorio.updateMany({ where: { usuarioId: ing, salidaEn: null }, data: { salidaEn: new Date() } }));
  const libre = await como(ing, (tx) => tx.sesionUso.count({ where: { estacionId: nueva.id, finEn: null } }));
  registrar(15, "Finalizar una sesión", fin.count === 1 && libre === 0, "liberada con observaciones");

  // 16. Registrar y resolver un incidente (con componente afectado)
  const conComp = await como(ing, (tx) =>
    tx.asignacionComponente.findFirstOrThrow({ where: { retiradoEn: null, estacion: { codigo: plan.codigo } }, select: { componenteId: true, estacionId: true } }),
  );
  const inc = await como(estudiante, (tx) =>
    tx.incidencia.create({ data: { estacionId: conComp.estacionId, componenteId: conComp.componenteId, reportadaPorId: estudiante, descripcion: "Escenario 16: el componente no responde" }, select: { id: true } }),
  );
  await como(ing, async (tx) => {
    await tx.incidencia.update({ where: { id: inc.id }, data: { estado: "EN_PROCESO" } });
    await tx.mantenimiento.create({ data: { estacionId: conComp.estacionId, incidenciaId: inc.id, realizadoPorId: ing, descripcion: "Atención iniciada" } });
  });
  await como(ing, async (tx) => {
    const ahora = new Date();
    await tx.incidencia.update({ where: { id: inc.id }, data: { estado: "RESUELTA", resueltaEn: ahora, solucion: "Componente reconectado" } });
    await tx.mantenimiento.updateMany({ where: { incidenciaId: inc.id, finEn: null }, data: { finEn: ahora } });
  });
  const i16 = await como(ing, (tx) => tx.incidencia.findUniqueOrThrow({ where: { id: inc.id }, select: { estado: true, solucion: true, componenteId: true, mantenimientos: { select: { finEn: true } } } }));
  registrar(16, "Registrar y resolver un incidente", i16.estado === "RESUELTA" && Boolean(i16.solucion) && i16.componenteId === conComp.componenteId && i16.mantenimientos.every((m) => m.finEn), "abierta → en proceso → resuelta con solución");

  // 17. Equipos de prácticas (consulta y área separada)
  const pr = await como(ing, (tx) => tx.estacion.findMany({ where: { categoria: "PRACTICAS", esExterna: false }, select: { id: true, codigo: true } }));
  const esperadosPr = analisis.equipos.filter((e) => e.categoria === "PRACTICAS").length;
  d = await distribucion(admin);
  const ocupadas17 = new Set(d.vigentes.map((v) => v.posicionId));
  const prLibre = d.posiciones.find((p) => p.area.categoria === "PRACTICAS" && !ocupadas17.has(p.id));
  const labLibre = d.posiciones.find((p) => p.area.categoria === "LABORATORIO" && !ocupadas17.has(p.id));
  const prSinUbicar = pr.find((x) => !d.vigentes.some((v) => v.estacionId === x.id));
  let zona = "sin datos";
  if (prSinUbicar && labLibre) zona = (await falla(() => como(admin, (tx) => aplicarDistribucion(tx, admin, d.lab.versionDistribucion, [{ estacionId: prSinUbicar.id, posicionId: labLibre.id }])))) ?? "aceptado";
  registrar(17, "Consultar los equipos de prácticas", pr.length >= esperadosPr && esperadosPr > 0 && zona === "23514", `${pr.length} equipos · ubicar en zona de estaciones: ${zona}`);

  // 18. Inventario de sillas
  const sillas = await como(ing, (tx) => tx.mobiliario.findMany({ where: { tipo: "SILLA" }, select: { id: true } }));
  const e18 = await como(ing, (tx) => tx.mobiliario.updateMany({ where: { id: sillas[0]?.id }, data: { estado: "DANADO" } }));
  const a18 = await como(admin, async (tx) => {
    const a = await tx.mobiliario.updateMany({ where: { id: sillas[0]?.id }, data: { estado: "DANADO" } });
    await tx.mobiliario.updateMany({ where: { id: sillas[0]?.id }, data: { estado: "BUENO" } });
    return a.count;
  });
  registrar(18, "Gestionar el inventario de sillas", sillas.length >= analisis.mobiliario.length && e18.count === 0 && a18 === 1, `${sillas.length} sillas · ingeniero no modifica · administrador sí`);

  // 19. Actualizar después el código de un monitor (y que una reimportación no lo revierta)
  // Repetible: si una ejecución anterior ya completó el monitor (código ESC-MON-…), se vuelve a dejar
  // pendiente antes de probar, y al terminar se restaura su estado anterior.
  const camposMon = { id: true, claveImportacion: true, codigoPatrimonial: true, pendiente: true, notaPendiente: true } as const;
  let monitor = await como(admin, (tx) =>
    tx.componente.findFirst({ where: { tipo: "MONITOR", pendiente: true, claveImportacion: { not: null } }, select: camposMon }),
  );
  if (!monitor) {
    const previo = await como(admin, (tx) =>
      tx.componente.findFirst({ where: { tipo: "MONITOR", claveImportacion: { not: null }, codigoPatrimonial: { startsWith: "ESC-MON-" } }, select: camposMon }),
    );
    if (previo) {
      await como(admin, (tx) => tx.componente.update({ where: { id: previo.id }, data: { codigoPatrimonial: null, pendiente: true } }));
      monitor = { ...previo, codigoPatrimonial: null, pendiente: true };
    }
  }
  let ok19 = false;
  let det19 = "no hay monitores pendientes en la base de pruebas";
  if (monitor) {
    const original = monitor;
    const codigoMon = `ESC-MON-${Date.now().toString(36).toUpperCase()}`;
    await como(admin, (tx) => tx.componente.update({ where: { id: original.id }, data: { codigoPatrimonial: codigoMon, pendiente: false, notaPendiente: null } }));
    await mantenimiento((tx) => aplicarImportacion(tx, analisis, opciones));
    const tras = await como(ing, (tx) => tx.componente.findUniqueOrThrow({ where: { id: original.id }, select: { codigoPatrimonial: true, pendiente: true } }));
    ok19 = tras.codigoPatrimonial === codigoMon && !tras.pendiente;
    det19 = `${original.claveImportacion}: código conservado tras reimportar = ${ok19}`;
    await como(admin, (tx) =>
      tx.componente.update({ where: { id: original.id }, data: { codigoPatrimonial: original.codigoPatrimonial, pendiente: original.pendiente, notaPendiente: original.notaPendiente } }),
    );
  }
  registrar(19, "Actualizar posteriormente el código de un monitor", ok19, det19);

  // 20. Teléfono: verificación manual en el navegador (viewport 375×812)
  resultados.push({ n: 20, nombre: "Verificar la interfaz desde un teléfono", estado: "MANUAL", detalle: "Se verifica en el navegador (375×812): ver 06_PRUEBAS y las capturas" });

  // Limpieza: el mapa vuelve a como estaba (el equipo del escenario queda fuera del mapa).
  const vf = (await distribucion(admin)).lab.versionDistribucion;
  await como(admin, (tx) =>
    aplicarDistribucion(tx, admin, vf, [
      { estacionId: nueva.id, posicionId: null },
      { estacionId: pareja.estacionId, posicionId: pareja.posicionId },
      ...apartados,
    ]),
  );
  void prLibre;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    for (const r of resultados.sort((a, b) => a.n - b.n)) console.log(`${r.estado.padEnd(6)}| ${String(r.n).padStart(2)}. ${r.nombre} (${r.detalle})`);
    const fallan = resultados.filter((r) => r.estado === "FALLA").length;
    console.log(`\nTotal: ${resultados.length} · Pasan: ${resultados.filter((r) => r.estado === "PASA").length} · Manuales: ${resultados.filter((r) => r.estado === "MANUAL").length} · Fallan: ${fallan}`);
    if (fallan) process.exitCode = 1;
    await Promise.all([app.$disconnect(), mig.$disconnect()]);
  });
