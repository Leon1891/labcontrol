/**
 * Integra el libro de monitores (Numero · Codigo · Modelo) con los equipos del inventario.
 *
 *   npm run inventario:monitores -- <ruta.xlsx>            vista previa (no modifica nada)
 *   npm run inventario:monitores -- <ruta.xlsx> --aplicar  integra (idempotente, no sobrescribe)
 *
 * El informe se guarda en datos-privados/informes/ (excluida del repositorio).
 */
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { leerLibro } from "../src/lib/importacion/xlsx";
import { analizarMonitores, aplicarMonitores, type ResultadoMonitor } from "../src/lib/importacion/monitores";
import { sha256 } from "../src/lib/importacion/aplicar";

const celda = (v: unknown) => String(v ?? "").replace(/\|/g, "\\|");

async function main() {
  const args = process.argv.slice(2);
  const ruta = args.find((a) => !a.startsWith("--"));
  const aplicar = args.includes("--aplicar");
  if (!ruta) {
    console.error("Uso: npm run inventario:monitores -- <ruta.xlsx> [--aplicar]");
    process.exit(2);
  }
  const buf = readFileSync(ruta);
  const sha = sha256(buf);
  const analisis = analizarMonitores(leerLibro(buf));
  const nombre = path.basename(ruta);
  console.log(`Archivo: ${nombre} (sha256 ${sha.slice(0, 12)}…)`);
  console.log(`Monitores en el libro: ${analisis.filas.length} · Errores: ${analisis.errores} · Advertencias: ${analisis.hallazgos.length - analisis.errores}`);
  for (const f of analisis.filas) console.log(`  ${f.equipo.padEnd(8)} ← ${f.codigo}  ${[f.marca, f.modelo].filter(Boolean).join(" ")}`);
  for (const h of analisis.hallazgos) console.log(`  [${h.nivel}] fila ${h.fila ?? "-"}: ${h.mensaje}`);

  let resultados: ResultadoMonitor[] | undefined;
  let importacionId: string | undefined;
  if (aplicar) {
    if (analisis.errores > 0) {
      console.error("El libro tiene errores. No se integró nada.");
      process.exitCode = 1;
    } else {
      const url = process.env.MIGRATION_DATABASE_URL;
      if (!url) throw new Error("MIGRATION_DATABASE_URL no definido");
      const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
      try {
        const r = await prisma.$transaction(
          async (tx) => {
            await tx.$executeRaw`SELECT set_config('lc.contexto', 'mantenimiento', true)`;
            const admin = await tx.usuario.findFirst({ where: { rol: "ADMINISTRADOR", activo: true }, orderBy: { creadoEn: "asc" }, select: { id: true } });
            return aplicarMonitores(tx, analisis, { archivoNombre: nombre, archivoSha256: sha, usuarioId: admin?.id ?? null });
          },
          { timeout: 120_000 },
        );
        resultados = r.resultados;
        importacionId = r.importacionId;
        const conteo: Record<string, number> = {};
        for (const x of resultados) conteo[x.accion] = (conteo[x.accion] ?? 0) + 1;
        console.log("Resultado:", Object.entries(conteo).map(([k, v]) => `${k} ${v}`).join(" · "));
        for (const x of resultados.filter((y) => y.detalle)) console.log(`  ${x.equipo}: ${x.accion} — ${x.detalle}`);
      } finally {
        await prisma.$disconnect();
      }
    }
  }

  const l: string[] = [
    "# Informe de integración de monitores",
    "",
    `- Archivo: \`${nombre}\``,
    `- SHA-256: \`${sha}\``,
    `- Modo: ${aplicar && resultados ? "**aplicado**" : "vista previa (sin cambios en la base de datos)"}`,
    importacionId ? `- Registro de importación: \`${importacionId}\`` : "",
    "",
    "| Fila | Equipo | Código de monitor | Marca | Modelo | Resultado |",
    "| ---: | --- | --- | --- | --- | --- |",
    ...analisis.filas.map((f) => {
      const r = resultados?.find((x) => x.equipo === f.equipo);
      return `| ${f.fila} | ${f.equipo} | ${f.codigo} | ${celda(f.marca)} | ${celda(f.modelo)} | ${r ? `${r.accion}${r.detalle ? ` — ${celda(r.detalle)}` : ""}` : "—"} |`;
    }),
    "",
    "## Hallazgos",
    "",
    ...(analisis.hallazgos.length ? analisis.hallazgos.map((h) => `- [${h.nivel}] fila ${h.fila ?? "-"}: ${h.mensaje}`) : ["Ninguno."]),
    "",
  ];
  const dir = path.join(process.cwd(), "datos-privados", "informes");
  mkdirSync(dir, { recursive: true });
  const marca = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const salida = path.join(dir, `monitores-${aplicar ? "aplicado" : "vista-previa"}-${marca}.md`);
  writeFileSync(salida, l.filter((x, i) => x !== "" || l[i - 1] !== "").join("\n"));
  console.log(`Informe: ${path.relative(process.cwd(), salida)}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
