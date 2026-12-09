import type { Prisma } from "@/generated/prisma/client";
import { normalizarEncabezado } from "./inventario";
import type { Hoja } from "./xlsx";

/**
 * Integración del libro de monitores (p. ej. «Monitores.xlsx»): una fila por equipo con
 *   Numero (número de caja) · Codigo (código de inventario del monitor) · Modelo
 *
 * Reglas:
 *  - Se relaciona el monitor con su EQUIPO (CAJA-NN) por número de caja, no por posición en el mapa.
 *  - Solo completa el monitor pendiente de cada caja: nunca sobrescribe un código ya registrado
 *    (si difiere, queda como conflicto para revisión).
 *  - Rechaza códigos duplicados dentro del libro o ya usados por otro componente.
 *  - Es idempotente: una segunda ejecución no cambia nada ("sin cambios").
 *  - No infiere códigos de otros equipos: solo usa las filas presentes en el libro.
 */

export type FilaMonitor = { fila: number; numeroCaja: number; equipo: string; codigo: string; marca: string | null; modelo: string | null };
export type HallazgoMonitor = { nivel: "error" | "advertencia"; fila?: number; codigo?: string; mensaje: string };
export type AnalisisMonitores = { filas: FilaMonitor[]; hallazgos: HallazgoMonitor[]; errores: number };

const ENCABEZADOS = { numero: ["numero", "número", "n° caja", "caja", "equipo"], codigo: ["codigo", "código", "código de monitor", "codigo de monitor"], modelo: ["modelo"] };
const CODIGO = /^[A-Z]-\d{4,6}$/;
const limpio = (s: string | undefined) => (s ?? "").replace(/ /g, " ").trim();

/** «Dell P2725H» → marca «Dell», modelo «P2725H». Si no hay marca reconocible, todo va a modelo. */
export function separarModelo(texto: string): { marca: string | null; modelo: string | null } {
  const t = limpio(texto);
  if (!t) return { marca: null, modelo: null };
  const m = /^(Dell|HP|Lenovo|Samsung|LG|Acer|Asus|AOC|ViewSonic|BenQ)\s+(.+)$/i.exec(t);
  return m ? { marca: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), modelo: m[2].trim() } : { marca: null, modelo: t };
}

export function analizarMonitores(hojas: Hoja[]): AnalisisMonitores {
  const hallazgos: HallazgoMonitor[] = [];
  const filas: FilaMonitor[] = [];
  // Busca la primera hoja con encabezados reconocibles (pueden no estar en la fila 1).
  let hoja: Hoja | undefined;
  let filaEnc = -1;
  let idx: { numero: number; codigo: number; modelo: number } | null = null;
  for (const h of hojas) {
    for (let f = 0; f < Math.min(h.filas.length, 15) && !idx; f++) {
      const enc = (h.filas[f] ?? []).map((c) => normalizarEncabezado(limpio(c)));
      const buscar = (opciones: string[]) => enc.findIndex((e) => opciones.includes(e));
      const numero = buscar(ENCABEZADOS.numero);
      const codigo = buscar(ENCABEZADOS.codigo);
      if (numero >= 0 && codigo >= 0) {
        idx = { numero, codigo, modelo: buscar(ENCABEZADOS.modelo) };
        filaEnc = f;
        hoja = h;
      }
    }
    if (idx) break;
  }
  if (!hoja || !idx) {
    hallazgos.push({ nivel: "error", mensaje: "No se encontraron los encabezados «Numero» y «Codigo» en el libro." });
    return { filas, hallazgos, errores: 1 };
  }

  const numeros = new Map<number, number>();
  const codigos = new Map<string, number>();
  for (let f = filaEnc + 1; f < hoja.filas.length; f++) {
    const celdas = hoja.filas[f] ?? [];
    const numeroTxt = limpio(celdas[idx.numero]);
    const codigo = limpio(celdas[idx.codigo]).toUpperCase();
    const modeloTxt = idx.modelo >= 0 ? limpio(celdas[idx.modelo]) : "";
    if (!numeroTxt && !codigo && !modeloTxt) continue;
    const nFila = f + 1;
    if (!/^\d+$/.test(numeroTxt)) {
      hallazgos.push({ nivel: "error", fila: nFila, codigo: numeroTxt, mensaje: "Número de equipo vacío o no numérico." });
      continue;
    }
    const numeroCaja = Number(numeroTxt);
    if (!codigo) {
      hallazgos.push({ nivel: "advertencia", fila: nFila, mensaje: `Equipo ${numeroCaja}: fila sin código de monitor; el monitor sigue pendiente.` });
      continue;
    }
    if (!CODIGO.test(codigo)) {
      hallazgos.push({ nivel: "error", fila: nFila, codigo, mensaje: "Formato de código no reconocido (se esperaba Letra-números, p. ej. G-16032)." });
      continue;
    }
    if (numeros.has(numeroCaja)) {
      hallazgos.push({ nivel: "error", fila: nFila, codigo: String(numeroCaja), mensaje: `Equipo ${numeroCaja} repetido (también en la fila ${numeros.get(numeroCaja)}).` });
      continue;
    }
    if (codigos.has(codigo)) {
      hallazgos.push({ nivel: "error", fila: nFila, codigo, mensaje: `Código repetido (también en la fila ${codigos.get(codigo)}).` });
      continue;
    }
    numeros.set(numeroCaja, nFila);
    codigos.set(codigo, nFila);
    filas.push({ fila: nFila, numeroCaja, equipo: `CAJA-${numeroCaja}`, codigo, ...separarModelo(modeloTxt) });
  }
  return { filas, hallazgos, errores: hallazgos.filter((h) => h.nivel === "error").length };
}

export type ResultadoMonitor = { equipo: string; codigo: string; accion: "completado" | "sin_cambios" | "conflicto" | "omitido"; detalle?: string };

type Tx = Prisma.TransactionClient;

/** Aplica el análisis en la transacción recibida (contexto de mantenimiento o administrador). */
export async function aplicarMonitores(
  tx: Tx,
  a: AnalisisMonitores,
  opciones: { archivoNombre: string; archivoSha256: string; usuarioId: string | null },
): Promise<{ importacionId: string; resultados: ResultadoMonitor[] }> {
  if (a.errores > 0) throw new Error("El libro de monitores tiene errores: corríjalos antes de importar.");
  const resultados: ResultadoMonitor[] = [];
  for (const f of a.filas) {
    const est = await tx.estacion.findUnique({ where: { codigo: f.equipo }, select: { id: true } });
    if (!est) {
      resultados.push({ equipo: f.equipo, codigo: f.codigo, accion: "omitido", detalle: "El equipo no existe en el inventario." });
      continue;
    }
    // Monitor instalado hoy en ese equipo (normalmente el creado por el importador, pendiente).
    const asignacion = await tx.asignacionComponente.findFirst({
      where: { estacionId: est.id, retiradoEn: null, componente: { tipo: "MONITOR" } },
      select: { componente: true },
      orderBy: { asignadoEn: "asc" },
    });
    const otro = await tx.componente.findUnique({ where: { codigoPatrimonial: f.codigo }, select: { id: true } });
    if (!asignacion) {
      resultados.push({ equipo: f.equipo, codigo: f.codigo, accion: "omitido", detalle: "El equipo no tiene un monitor registrado al cual asignar el código." });
      continue;
    }
    const m = asignacion.componente;
    if (m.codigoPatrimonial === f.codigo) {
      const datos: Prisma.ComponenteUncheckedUpdateInput = {};
      if (!m.marca && f.marca) datos.marca = f.marca;
      if (!m.modelo && f.modelo) datos.modelo = f.modelo;
      if (Object.keys(datos).length) await tx.componente.update({ where: { id: m.id }, data: datos });
      resultados.push({ equipo: f.equipo, codigo: f.codigo, accion: Object.keys(datos).length ? "completado" : "sin_cambios" });
      continue;
    }
    if (m.codigoPatrimonial) {
      resultados.push({ equipo: f.equipo, codigo: f.codigo, accion: "conflicto", detalle: `El monitor ya tiene el código ${m.codigoPatrimonial}; no se sobrescribió.` });
      continue;
    }
    if (otro) {
      resultados.push({ equipo: f.equipo, codigo: f.codigo, accion: "conflicto", detalle: "El código ya pertenece a otro componente; no se asignó." });
      continue;
    }
    await tx.componente.update({
      where: { id: m.id },
      data: {
        codigoPatrimonial: f.codigo,
        marca: m.marca ?? f.marca,
        modelo: m.modelo ?? f.modelo,
        // pendiente y nota_pendiente los recalcula el trigger componentes_estado_registro.
        detalles: { ...((m.detalles as Record<string, unknown> | null) ?? {}), monitor: { archivo: opciones.archivoNombre, fila: f.fila } },
        actualizadoPorId: opciones.usuarioId,
      },
    });
    resultados.push({ equipo: f.equipo, codigo: f.codigo, accion: "completado" });
  }

  const conteo = { completado: 0, sin_cambios: 0, conflicto: 0, omitido: 0 };
  for (const r of resultados) conteo[r.accion]++;
  const importacion = await tx.importacionInventario.create({
    data: {
      archivoNombre: opciones.archivoNombre.slice(0, 200),
      archivoSha256: opciones.archivoSha256,
      usuarioId: opciones.usuarioId,
      resumen: { tipo: "MONITORES", filas: a.filas.length, conteo } as Prisma.InputJsonValue,
      informe: { hallazgos: a.hallazgos, resultados } as unknown as Prisma.InputJsonValue,
    },
  });
  await tx.auditoria.createMany({
    data: [
      {
        usuarioId: opciones.usuarioId,
        accion: "MONITORES_IMPORTADOS",
        entidad: "importacion_inventario",
        entidadId: importacion.id,
        detalles: { archivo: opciones.archivoNombre, sha256: opciones.archivoSha256, conteo } as Prisma.InputJsonValue,
      },
    ],
  });
  return { importacionId: importacion.id, resultados };
}
