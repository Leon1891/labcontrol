import type { ResultadoImportacion } from "./aplicar";
import type { Analisis } from "./inventario";

const fila = (celdas: (string | number | null | undefined)[]) => `| ${celdas.map((c) => String(c ?? "").replace(/\|/g, "\\|")).join(" | ")} |`;

/** Informe de importación en Markdown (vista previa o resultado aplicado). */
export function informeMarkdown(a: Analisis, archivo: string, sha: string, r?: ResultadoImportacion): string {
  const l: string[] = [];
  l.push(`# Informe de importación del inventario`, "");
  l.push(`- Archivo: \`${archivo}\``, `- SHA-256: \`${sha}\``, `- Modo: ${r ? "**aplicado**" : "vista previa (sin cambios en la base de datos)"}`, "");
  l.push(`## Resumen`, "", fila(["Concepto", "Cantidad"]), fila(["---", "---:"]));
  l.push(fila(["Cajas (computadoras del laboratorio)", a.resumen.cajas]));
  l.push(fila(["Equipos de prácticas", a.resumen.equiposPracticas]));
  l.push(fila(["Componentes", a.resumen.componentes]));
  l.push(fila(["Componentes pendientes de registrar (sin código)", a.resumen.componentesPendientes]));
  l.push(fila(["Componentes pendientes de verificación (código por confirmar)", a.resumen.componentesPorVerificar]));
  l.push(fila(["Sillas", a.resumen.sillas]));
  l.push(fila(["Errores", a.resumen.errores]));
  l.push(fila(["Advertencias", a.resumen.advertencias]));
  l.push(fila(["Filas de la hoja Origen (solo trazabilidad)", a.filasOrigen]), "");
  if (r) {
    l.push(`## Resultado en la base de datos`, "", fila(["Entidad", "Creados", "Completados", "Sin cambios", "Conflictos", "Omitidos"]), fila(["---", "---:", "---:", "---:", "---:", "---:"]));
    for (const [k, v] of Object.entries(r.conteo)) l.push(fila([k, v.creado, v.completado, v.sin_cambios, v.conflicto, v.omitido]));
    l.push("", `Registro de importación: \`${r.importacionId}\``, "");
    const conflictos = r.cambios.filter((c) => c.accion === "conflicto" || c.accion === "omitido");
    if (conflictos.length) {
      l.push(`### Conflictos y omisiones (no se sobrescribió nada)`, "", fila(["Clave", "Acción", "Detalle"]), fila(["---", "---", "---"]));
      for (const c of conflictos) l.push(fila([c.clave, c.accion, c.detalle]));
      l.push("");
    }
  }
  l.push(`## Equipos`, "", fila(["Equipo", "N° caja", "Código", "Componentes", "Pendientes", "Procedencia"]), fila(["---", "---:", "---", "---:", "---:", "---"]));
  for (const e of a.equipos) l.push(fila([e.codigo, e.numeroCaja, e.codigoPatrimonial ?? "pendiente", e.componentes.length, e.componentes.filter((c) => c.pendiente).length, e.procedencia]));
  l.push("", `## Componentes pendientes de completar`, "", fila(["Equipo", "Componente", "Motivo"]), fila(["---", "---", "---"]));
  for (const e of a.equipos) for (const c of e.componentes.filter((x) => x.pendiente)) l.push(fila([e.codigo, c.descripcion, c.notaPendiente]));
  l.push("", `## Componentes pendientes de verificación`, "", fila(["Equipo", "Componente", "Código", "Motivo"]), fila(["---", "---", "---", "---"]));
  for (const e of a.equipos) for (const c of e.componentes.filter((x) => x.porVerificar)) l.push(fila([e.codigo, c.descripcion, c.codigoPatrimonial ?? c.numeroSerie, c.notaVerificacion]));
  l.push("", `## Hallazgos`, "", fila(["Nivel", "Hoja", "Fila", "Columna", "Código", "Mensaje"]), fila(["---", "---", "---:", "---", "---", "---"]));
  for (const h of a.hallazgos) l.push(fila([h.nivel, h.hoja, h.fila, h.columna, h.codigo, h.mensaje]));
  if (a.verificacion.filas.length) {
    l.push("", `## Hoja «Verificación» (conservada como referencia)`, "", fila(a.verificacion.encabezados), fila(a.verificacion.encabezados.map(() => "---")));
    for (const f of a.verificacion.filas) l.push(fila(f));
  }
  return l.join("\n") + "\n";
}
