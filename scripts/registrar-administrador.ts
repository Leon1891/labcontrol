/**
 * Registra (o reactiva) la cuenta de ADMINISTRADOR de una persona real, con su correo
 * institucional docente. No usa contraseñas: el acceso es con un código de un solo uso que
 * llega al correo (en esta computadora, al buzón local http://localhost:8025).
 *
 *   npm run admin:registrar                                   pregunta los datos
 *   npm run admin:registrar -- --correo x@unah.edu.hn --nombre "Nombre Apellido"
 *   npm run admin:registrar -- --estado                       solo informa si hay administradores
 *
 * Los datos de la persona NO se guardan en el repositorio: viven solo en la base de datos local.
 */
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { DOMINIOS_DOCENTES_PREDETERMINADOS, esCorreoDocente, listarDominios, normalizarCorreo, parsearDominios } from "../src/lib/correo";

function argumento(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error("MIGRATION_DATABASE_URL no definido en .env");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const dominios = process.env.DOMINIOS_DOCENTES ? parsearDominios(process.env.DOMINIOS_DOCENTES) : [...DOMINIOS_DOCENTES_PREDETERMINADOS];
  try {
    const administradores = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('lc.contexto', 'mantenimiento', true)`;
      return tx.usuario.count({ where: { rol: "ADMINISTRADOR", activo: true } });
    });
    if (process.argv.includes("--estado")) {
      console.log(administradores > 0 ? `ADMINISTRADORES_ACTIVOS=${administradores}` : "SIN_ADMINISTRADOR");
      process.exitCode = administradores > 0 ? 0 : 3;
      return;
    }

    let correo = argumento("correo");
    let nombre = argumento("nombre");
    if (!correo || !nombre) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      console.log("\nRegistro del administrador de LabControl");
      console.log(`Use su correo institucional docente (${listarDominios(dominios)}).`);
      console.log("Al iniciar sesión, el código de acceso llegará al buzón local http://localhost:8025\n");
      correo ??= await rl.question("Correo institucional: ");
      nombre ??= await rl.question("Nombre completo: ");
      rl.close();
    }
    correo = normalizarCorreo(correo ?? "");
    nombre = (nombre ?? "").trim().replace(/\s+/g, " ");
    if (!esCorreoDocente(correo, dominios)) throw new Error(`Correo no válido: debe ser un correo institucional docente (${listarDominios(dominios)}).`);
    if (/\.demo@|^demo\.|prueba|test/i.test(correo)) throw new Error("No se admiten correos de demostración o de prueba.");
    if (nombre.length < 5 || nombre.length > 120 || !/^[\p{L}][\p{L} .'-]+$/u.test(nombre)) throw new Error("Escriba el nombre completo (solo letras, entre 5 y 120 caracteres).");

    const resultado = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('lc.contexto', 'mantenimiento', true)`;
      const existente = await tx.usuario.findUnique({ where: { correo } });
      const u = existente
        ? await tx.usuario.update({ where: { id: existente.id }, data: { nombre, rol: "ADMINISTRADOR", activo: true, revocadoEn: null } })
        : await tx.usuario.create({ data: { correo, nombre, rol: "ADMINISTRADOR" } });
      await tx.auditoria.createMany({
        data: [{ usuarioId: u.id, accion: existente ? "ADMINISTRADOR_REACTIVADO" : "ADMINISTRADOR_REGISTRADO", entidad: "usuario", entidadId: u.id, detalles: { origen: "scripts/registrar-administrador.ts" } }],
      });
      return existente ? "actualizado" : "creado";
    });
    console.log(`\nAdministrador ${resultado}: ${nombre} <${correo}>.`);
    console.log("Para entrar: abra LabControl, escriba ese correo y copie el código desde http://localhost:8025");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
