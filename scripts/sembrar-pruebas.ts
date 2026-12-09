/**
 * Datos SINTÉTICOS exclusivamente para la base de PRUEBAS aislada (nombre con «prueba»).
 * Antes eran el seed general; se separaron para que la base definitiva nunca los reciba.
 *   DATABASE_URL/MIGRATION_DATABASE_URL apuntando a labcontrol_pruebas
 *   npx tsx scripts/sembrar-pruebas.ts
 * Todos los registros llevan el prefijo DEMO- o el dominio *.demo@ y la marca es_sintetica.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import type { TipoComponente } from "../src/generated/prisma/enums";
import { AREAS_PLANO, posicionesPlano } from "../src/lib/mapa";
import { esCorreoDocente, normalizarCorreo } from "../src/lib/correo";

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) throw new Error("MIGRATION_DATABASE_URL no definido");
if (!/prueba/i.test(new URL(url).pathname)) {
  console.error("Estos datos sintéticos solo se cargan en una base de PRUEBAS (su nombre debe contener «prueba»).");
  process.exit(2);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const COMPONENTES_BASE: { tipo: TipoComponente; sufijo: string; marca: string; modelo: string; descripcion: string }[] = [
  { tipo: "CPU", sufijo: "CPU", marca: "Genérico", modelo: "Gabinete de escritorio", descripcion: "CPU / gabinete (dato de demostración)" },
  { tipo: "MONITOR", sufijo: "MON", marca: "Genérico", modelo: 'Monitor 21.5"', descripcion: "Monitor (dato de demostración)" },
  { tipo: "TECLADO", sufijo: "TEC", marca: "Genérico", modelo: "Teclado USB", descripcion: "Teclado (dato de demostración)" },
  { tipo: "MOUSE", sufijo: "MOU", marca: "Genérico", modelo: "Mouse óptico USB", descripcion: "Mouse (dato de demostración)" },
  { tipo: "CABLE_ALIMENTACION", sufijo: "PWR", marca: "Genérico", modelo: "Cable de poder", descripcion: "Cable de alimentación (dato de demostración)" },
];

async function main() {
  const adminCorreo = normalizarCorreo("jefatura.demo@unah.edu.hn");
  if (!esCorreoDocente(adminCorreo)) throw new Error("El administrador sintético de pruebas debe pertenecer al dominio @unah.edu.hn");
  const adminNombre = "Jefatura de Departamento (demo)";

  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('lc.contexto', 'mantenimiento', true)`;

      const admin = await tx.usuario.upsert({
        where: { correo: adminCorreo },
        update: {},
        create: { correo: adminCorreo, nombre: adminNombre, rol: "ADMINISTRADOR" },
      });
      const ingeniero = await tx.usuario.upsert({
        where: { correo: "ingeniero.demo@unah.edu.hn" },
        update: {},
        create: { correo: "ingeniero.demo@unah.edu.hn", nombre: "Ingeniero de demostración", rol: "INGENIERO" },
      });

      const lab = await tx.laboratorio.upsert({
        where: { codigo: "LAB-IS-01" },
        update: {},
        create: { codigo: "LAB-IS-01", nombre: "Laboratorio de Ingeniería en Sistemas", ubicacion: "UNAH Comayagua" },
      });

      // Plano: áreas y posiciones físicas (independientes de las computadoras).
      const areas = new Map<string, string>();
      for (const a of AREAS_PLANO) {
        const area = await tx.area.upsert({
          where: { laboratorioId_codigo: { laboratorioId: lab.id, codigo: a.codigo } },
          update: {},
          create: { laboratorioId: lab.id, codigo: a.codigo, nombre: a.nombre, categoria: a.categoria, orden: a.orden },
        });
        areas.set(a.codigo, area.id);
      }
      const posiciones = new Map<string, string>();
      for (const p of posicionesPlano()) {
        const areaId = areas.get(p.area)!;
        const pos = await tx.posicion.upsert({
          where: { areaId_codigo: { areaId, codigo: p.codigo } },
          update: {},
          create: { areaId, codigo: p.codigo, posX: p.x, posY: p.y, orden: p.orden },
        });
        posiciones.set(`${p.area}:${p.codigo}`, pos.id);
      }

      // Estaciones de DEMOSTRACIÓN EST-21…EST-39, colocadas en las posiciones 01–19.
      for (let i = 0; i < 19; i++) {
        const numero = 21 + i;
        const codigo = `EST-${numero}`;
        const est = await tx.estacion.upsert({
          where: { codigo },
          update: {},
          create: {
            codigo,
            nombre: `Estación ${numero}`,
            laboratorioId: lab.id,
            esSintetica: true,
            notas: "Registro sintético de demostración. Sin código patrimonial ni número de caja confirmados.",
          },
        });
        const posicionId = posiciones.get(`ESTACIONES:${String(i + 1).padStart(2, "0")}`)!;
        const yaUbicada = await tx.ubicacionEstacion.findFirst({ where: { estacionId: est.id, hasta: null } });
        const ocupada = await tx.ubicacionEstacion.findFirst({ where: { posicionId, hasta: null } });
        if (!yaUbicada && !ocupada) {
          await tx.ubicacionEstacion.create({
            data: { estacionId: est.id, posicionId, movimiento: "ASIGNACION", usuarioId: admin.id, motivo: "Distribución de demostración" },
          });
        }
        for (const c of COMPONENTES_BASE) {
          const codigoDemo = `DEMO-${c.sufijo}-${numero}`;
          const comp = await tx.componente.upsert({
            where: { codigoPatrimonial: codigoDemo },
            update: {},
            create: {
              tipo: c.tipo,
              codigoPatrimonial: codigoDemo,
              marca: c.marca,
              modelo: c.modelo,
              descripcion: c.descripcion,
              esSintetico: true,
            },
          });
          const activa = await tx.asignacionComponente.findFirst({ where: { componenteId: comp.id, retiradoEn: null } });
          if (!activa) {
            await tx.asignacionComponente.create({
              data: { componenteId: comp.id, estacionId: est.id, usuarioId: admin.id, motivo: "Asignación inicial (demostración)" },
            });
          }
        }
      }

      // Estado de demostración: una estación en mantenimiento y una falla reportada.
      await tx.estacion.updateMany({ where: { codigo: "EST-27", estado: "OPERATIVA" }, data: { estado: "MANTENIMIENTO" } });
      const est33 = await tx.estacion.findUniqueOrThrow({ where: { codigo: "EST-33" } });
      const descFalla = "El monitor no enciende (reporte de demostración).";
      const existe = await tx.incidencia.findFirst({ where: { estacionId: est33.id, descripcion: descFalla } });
      if (!existe) {
        await tx.incidencia.create({ data: { estacionId: est33.id, reportadaPorId: ingeniero.id, descripcion: descFalla } });
      }

      // Equipo externo de pruebas: NO pertenece al laboratorio y no aparece en el mapa.
      await tx.estacion.upsert({
        where: { codigo: "EXT-PRUEBA-01" },
        update: {},
        create: {
          codigo: "EXT-PRUEBA-01",
          nombre: "Equipo externo de pruebas",
          esExterna: true,
          notas: "Computadora de desarrollo usada para probar la captura automática. No pertenece al laboratorio.",
        },
      });

      const detalles: Prisma.InputJsonValue = { estaciones: 19, componentesPorEstacion: COMPONENTES_BASE.length };
      const previa = await tx.auditoria.findFirst({ where: { accion: "SEED_DEMOSTRACION" } });
      if (!previa) await tx.auditoria.create({ data: { accion: "SEED_DEMOSTRACION", entidad: "sistema", detalles } });
    },
    { timeout: 60000 },
  );
  console.log("Datos sintéticos de prueba cargados (idempotente).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
