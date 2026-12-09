/**
 * Registra (o reactiva) la cuenta de ADMINISTRADOR de una persona real. No usa contraseñas: el
 * acceso es con un código de un solo uso que llega al correo (en esta computadora, al buzón local
 * http://localhost:8025; no se envían correos a Internet).
 *
 *   npm run admin:registrar                                   pregunta los datos
 *   npm run admin:registrar -- --correo x@unah.edu.hn --nombre "Nombre Apellido"
 *   npm run admin:registrar -- --estado                       solo informa si hay administradores
 *
 * Modo presentación (correo personal, solo para la defensa del proyecto):
 *   npm run admin:registrar -- --presentacion --correo persona@gmail.com --nombre "Nombre Apellido"
 *   npm run admin:registrar -- --retirar-presentacion         desactiva esa cuenta y el modo
 * Solo puede existir UNA cuenta de presentación. El correo se guarda en la base local y en
 * ADMIN_CORREO_PRESENTACION del archivo .env (que nunca se versiona).
 *
 * Los datos de la persona NO se guardan en el repositorio: viven solo en esta computadora.
 */
import "dotenv/config";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface, type Interface } from "node:readline/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { DOMINIOS_DOCENTES_PREDETERMINADOS, esCorreoDocente, listarDominios, normalizarCorreo, parsearDominios } from "../src/lib/correo";

const CORREO_VALIDO = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const CORREO_FICTICIO = /\.demo@|^demo\.|prueba|test|example\.|ejemplo/i;

function argumento(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const bandera = (nombre: string) => process.argv.includes(`--${nombre}`);

/** Escribe (o vacía) ADMIN_CORREO_PRESENTACION en el .env local. */
function fijarCorreoPresentacionEnEnv(correo: string) {
  const archivo = path.join(process.cwd(), ".env");
  if (!existsSync(archivo)) return;
  let t = readFileSync(archivo, "utf8");
  const eol = t.includes("\r\n") ? "\r\n" : "\n";
  const linea = `ADMIN_CORREO_PRESENTACION=${correo}`;
  if (/^ADMIN_CORREO_PRESENTACION=.*$/m.test(t)) t = t.replace(/^ADMIN_CORREO_PRESENTACION=.*$/m, linea);
  else t = `${t.replace(/\s*$/, "")}${eol}${eol}# Modo presentación (solo para la defensa). Retirar: npm run admin:registrar -- --retirar-presentacion${eol}${linea}${eol}`;
  writeFileSync(archivo, t);
}

async function preguntarNoVacio(rl: Interface, texto: string): Promise<string> {
  for (let i = 0; i < 3; i++) {
    const r = (await rl.question(texto)).trim();
    if (r) return r;
  }
  throw new Error("No se escribió ningún valor.");
}

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error("MIGRATION_DATABASE_URL no definido en .env");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const dominios = process.env.DOMINIOS_DOCENTES ? parsearDominios(process.env.DOMINIOS_DOCENTES) : [...DOMINIOS_DOCENTES_PREDETERMINADOS];
  const enMantenimiento = <T,>(fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>) =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('lc.contexto', 'mantenimiento', true)`;
      return fn(tx);
    });
  try {
    if (bandera("estado")) {
      const administradores = await enMantenimiento((tx) => tx.usuario.count({ where: { rol: "ADMINISTRADOR", activo: true } }));
      console.log(administradores > 0 ? `ADMINISTRADORES_ACTIVOS=${administradores}` : "SIN_ADMINISTRADOR");
      process.exitCode = administradores > 0 ? 0 : 3;
      return;
    }

    if (bandera("retirar-presentacion")) {
      const r = await enMantenimiento(async (tx) => {
        const u = await tx.usuario.findFirst({ where: { correoPresentacion: true, activo: true } });
        if (!u) return null;
        await tx.sesionAuth.updateMany({ where: { usuarioId: u.id, revocadaEn: null }, data: { revocadaEn: new Date() } });
        await tx.usuario.update({ where: { id: u.id }, data: { activo: false, revocadoEn: new Date() } });
        await tx.auditoria.create({ data: { usuarioId: u.id, accion: "ADMINISTRADOR_PRESENTACION_RETIRADO", entidad: "usuario", entidadId: u.id, detalles: { origen: "scripts/registrar-administrador.ts" } } });
        return u.correo;
      });
      fijarCorreoPresentacionEnEnv("");
      console.log(r ? `Cuenta de presentación desactivada (${r}) y sesiones cerradas.` : "No había una cuenta de presentación activa.");
      console.log("Reinicie LabControl para que el cambio se aplique en la pantalla de acceso.");
      return;
    }

    let presentacion = bandera("presentacion");
    let correo = argumento("correo");
    let nombre = argumento("nombre");
    if (!correo || !nombre) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      try {
        console.log("\nRegistro del administrador de LabControl");
        console.log(`Use su correo institucional docente (${listarDominios(dominios)}).`);
        console.log("Al iniciar sesión, el código de acceso llegará al buzón local http://localhost:8025\n");
        correo ??= await preguntarNoVacio(rl, "Correo: ");
        correo = normalizarCorreo(correo);
        if (!presentacion && !esCorreoDocente(correo, dominios) && CORREO_VALIDO.test(correo)) {
          const r = (await rl.question("Ese correo no es institucional. ¿Es su correo personal SOLO para la presentación? (s/n): ")).trim();
          presentacion = /^s/i.test(r);
        }
        nombre ??= await preguntarNoVacio(rl, "Nombre completo: ");
      } finally {
        rl.close();
      }
    }
    correo = normalizarCorreo(correo ?? "");
    nombre = (nombre ?? "").trim().replace(/\s+/g, " ");
    if (CORREO_FICTICIO.test(correo)) throw new Error("No se admiten correos de demostración o de prueba.");
    if (presentacion) {
      if (!CORREO_VALIDO.test(correo)) throw new Error("Correo no válido.");
    } else if (!esCorreoDocente(correo, dominios)) {
      throw new Error(`Correo no válido: debe ser un correo institucional docente (${listarDominios(dominios)}).`);
    }
    if (nombre.length < 5 || nombre.length > 120 || !/^[\p{L}][\p{L} .'-]+$/u.test(nombre)) throw new Error("Escriba el nombre completo (solo letras, entre 5 y 120 caracteres).");

    const final = correo;
    const nombreFinal = nombre;
    const resultado = await enMantenimiento(async (tx) => {
      const existente = await tx.usuario.findUnique({ where: { correo: final } });
      if (presentacion && !esCorreoDocente(final, dominios)) {
        const otra = await tx.usuario.findFirst({ where: { correoPresentacion: true, NOT: { correo: final } } });
        if (otra?.activo) throw new Error("Ya existe otra cuenta de presentación activa. Retírela primero: npm run admin:registrar -- --retirar-presentacion");
        if (otra) {
          // Se reutiliza la fila de presentación anterior (desactivada) con el nuevo correo.
          await tx.usuario.update({ where: { id: otra.id }, data: { correo: final, nombre: nombreFinal, activo: true, revocadoEn: null } });
          await tx.auditoria.create({ data: { usuarioId: otra.id, accion: "ADMINISTRADOR_PRESENTACION_REGISTRADO", entidad: "usuario", entidadId: otra.id, detalles: { origen: "scripts/registrar-administrador.ts" } } });
          return "creado";
        }
      }
      const datos = { nombre: nombreFinal, rol: "ADMINISTRADOR" as const, activo: true, revocadoEn: null, correoPresentacion: presentacion && !esCorreoDocente(final, dominios) };
      const u = existente
        ? await tx.usuario.update({ where: { id: existente.id }, data: datos })
        : await tx.usuario.create({ data: { correo: final, ...datos } });
      const accion = datos.correoPresentacion ? "ADMINISTRADOR_PRESENTACION_REGISTRADO" : existente ? "ADMINISTRADOR_REACTIVADO" : "ADMINISTRADOR_REGISTRADO";
      await tx.auditoria.create({ data: { usuarioId: u.id, accion, entidad: "usuario", entidadId: u.id, detalles: { origen: "scripts/registrar-administrador.ts" } } });
      return existente ? "actualizado" : "creado";
    });
    if (presentacion && !esCorreoDocente(final, dominios)) {
      fijarCorreoPresentacionEnEnv(final);
      console.log(`\nAdministrador de PRESENTACIÓN ${resultado}: ${nombreFinal} <${final}>.`);
      console.log("Es una cuenta temporal. Después de la defensa: npm run admin:registrar -- --retirar-presentacion");
      console.log("Si LabControl ya estaba abierto, reinícielo (Detener LabControl y LabControl UNAH).");
    } else {
      console.log(`\nAdministrador ${resultado}: ${nombreFinal} <${final}>.`);
    }
    console.log("Para entrar: abra LabControl, escriba ese correo y copie el código desde http://localhost:8025");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
