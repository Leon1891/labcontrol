/**
 * Seed idempotente de LabControl: SOLO crea la estructura física del laboratorio.
 *
 *  - Laboratorio, áreas (estaciones y prácticas) y posiciones del plano.
 *  - NO crea computadoras, componentes, usuarios, usos, incidencias ni estadísticas:
 *    el inventario real se carga con el importador (npm run inventario:importar) y las
 *    personas se registran con scripts/registrar-administrador.ts o desde Administración.
 *  - Puede ejecutarse cuantas veces se quiera: nunca introduce datos de demostración.
 *
 * Se ejecuta con el rol propietario declarando el contexto RLS 'mantenimiento'.
 * Los datos sintéticos para pruebas viven solo en scripts de prueba (base «*_pruebas»).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { AREAS_PLANO, posicionesPlano } from "../src/lib/mapa";

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) throw new Error("MIGRATION_DATABASE_URL no definido");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

async function main() {
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('lc.contexto', 'mantenimiento', true)`;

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
      for (const p of posicionesPlano()) {
        const areaId = areas.get(p.area)!;
        await tx.posicion.upsert({
          where: { areaId_codigo: { areaId, codigo: p.codigo } },
          update: {},
          create: { areaId, codigo: p.codigo, posX: p.x, posY: p.y, orden: p.orden },
        });
      }
    },
    { timeout: 60000 },
  );
  console.log("Seed completado: estructura del laboratorio (sin datos de demostración).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
