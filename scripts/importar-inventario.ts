/**
 * Importador del inventario del laboratorio desde Excel (.xlsx).
 *
 *   npm run inventario:importar -- <ruta.xlsx>            vista previa (no modifica nada)
 *   npm run inventario:importar -- <ruta.xlsx> --aplicar  importa (idempotente)
 *
 * El informe se guarda en datos-privados/informes/ (carpeta excluida del repositorio).
 * El Excel institucional NUNCA se copia al repositorio.
 */
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { leerLibro } from "../src/lib/importacion/xlsx";
import { analizarInventario } from "../src/lib/importacion/inventario";
import { aplicarImportacion, sha256 } from "../src/lib/importacion/aplicar";
import { informeMarkdown } from "../src/lib/importacion/informe";

async function main() {
  const args = process.argv.slice(2);
  const ruta = args.find((a) => !a.startsWith("--"));
  const aplicar = args.includes("--aplicar");
  if (!ruta) {
    console.error("Uso: npm run inventario:importar -- <ruta.xlsx> [--aplicar]");
    process.exit(2);
  }
  const buf = readFileSync(ruta);
  const sha = sha256(buf);
  const analisis = analizarInventario(leerLibro(buf));
  const nombre = path.basename(ruta);
  const r = analisis.resumen;
  console.log(`Archivo: ${nombre} (sha256 ${sha.slice(0, 12)}…)`);
  console.log(`Cajas: ${r.cajas} · Prácticas: ${r.equiposPracticas} · Componentes: ${r.componentes} (pendientes ${r.componentesPendientes}) · Sillas: ${r.sillas}`);
  console.log(`Errores: ${r.errores} · Advertencias: ${r.advertencias}`);

  let resultado;
  if (aplicar) {
    if (r.errores > 0) {
      console.error("El libro tiene errores. Revise el informe; no se importó nada.");
      process.exitCode = 1;
    } else {
      const url = process.env.MIGRATION_DATABASE_URL;
      if (!url) throw new Error("MIGRATION_DATABASE_URL no definido");
      const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
      try {
        resultado = await prisma.$transaction(
          async (tx) => {
            await tx.$executeRaw`SELECT set_config('lc.contexto', 'mantenimiento', true)`;
            // Se atribuye al primer administrador activo; si aún no hay ninguno, queda sin usuario.
            const admin = await tx.usuario.findFirst({ where: { rol: "ADMINISTRADOR", activo: true }, orderBy: { creadoEn: "asc" }, select: { id: true } });
            return aplicarImportacion(tx, analisis, { archivoNombre: nombre, archivoSha256: sha, usuarioId: admin?.id ?? null });
          },
          { timeout: 120_000 },
        );
        for (const [k, v] of Object.entries(resultado.conteo)) {
          console.log(`${k}: creados ${v.creado}, completados ${v.completado}, sin cambios ${v.sin_cambios}, conflictos ${v.conflicto}, omitidos ${v.omitido}`);
        }
      } finally {
        await prisma.$disconnect();
      }
    }
  }
  const dir = path.join(process.cwd(), "datos-privados", "informes");
  mkdirSync(dir, { recursive: true });
  const marca = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const salida = path.join(dir, `importacion-${aplicar ? "aplicada" : "vista-previa"}-${marca}.md`);
  writeFileSync(salida, informeMarkdown(analisis, nombre, sha, resultado));
  console.log(`Informe: ${path.relative(process.cwd(), salida)}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
