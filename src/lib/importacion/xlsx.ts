import { inflateRawSync } from "node:zlib";

/**
 * Lector mínimo de libros .xlsx (Office Open XML) sin dependencias externas.
 *
 * Solo extrae el TEXTO de las celdas tal como aparece (cadenas compartidas, cadenas en
 * línea y números): no evalúa fórmulas, no interpreta estilos ni fechas. Es suficiente
 * para el inventario, cuyos valores son códigos y textos que deben conservarse
 * exactamente como están en el documento.
 */

export type Hoja = { nombre: string; filas: string[][] };

const MAXIMO_ARCHIVO = 20 * 1024 * 1024;
const MAXIMO_DESCOMPRIMIDO = 80 * 1024 * 1024;

/** Lee las entradas de un ZIP a partir del directorio central. */
function leerZip(buf: Buffer): Map<string, Buffer> {
  if (buf.length > MAXIMO_ARCHIVO) throw new Error("El archivo excede el tamaño permitido (20 MB).");
  // Registro "fin del directorio central" (EOCD): firma 0x06054b50 en los últimos 64 KB.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("El archivo no es un libro de Excel (.xlsx) válido.");
  const total = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entradas = new Map<string, Buffer>();
  let descomprimido = 0;
  for (let n = 0; n < total; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Directorio del libro dañado.");
    const metodo = buf.readUInt16LE(p + 10);
    const tamComprimido = buf.readUInt32LE(p + 20);
    const largoNombre = buf.readUInt16LE(p + 28);
    const largoExtra = buf.readUInt16LE(p + 30);
    const largoComentario = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nombre = buf.toString("utf8", p + 46, p + 46 + largoNombre);
    p += 46 + largoNombre + largoExtra + largoComentario;
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error("Entrada del libro dañada.");
    const inicio = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const datos = buf.subarray(inicio, inicio + tamComprimido);
    if (!/\.(xml|rels)$/i.test(nombre)) continue;
    const contenido = metodo === 0 ? datos : metodo === 8 ? inflateRawSync(datos, { maxOutputLength: MAXIMO_DESCOMPRIMIDO }) : null;
    if (!contenido) throw new Error(`Compresión no admitida en ${nombre}.`);
    descomprimido += contenido.length;
    if (descomprimido > MAXIMO_DESCOMPRIMIDO) throw new Error("El libro descomprimido es demasiado grande.");
    entradas.set(nombre.replace(/^\//, ""), contenido);
  }
  return entradas;
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodificar(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTIDADES[e.toLowerCase()] ?? _;
  });
}

/** Concatena todos los <t> de un fragmento (texto enriquecido incluido). */
function textoDe(fragmento: string): string {
  let r = "";
  for (const m of fragmento.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)) r += decodificar(m[1]);
  return r;
}

/** "AB12" → índice de columna 27 (base 0). */
function columna(ref: string): number {
  const letras = /^[A-Z]+/.exec(ref)?.[0] ?? "A";
  let n = 0;
  for (const c of letras) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

function rutaDe(objetivo: string): string {
  const t = objetivo.replace(/^\//, "");
  return t.startsWith("xl/") ? t : `xl/${t}`;
}

/** Lee todas las hojas del libro, en orden, con sus celdas como texto. */
export function leerLibro(buf: Buffer): Hoja[] {
  const zip = leerZip(buf);
  const texto = (nombre: string) => zip.get(nombre)?.toString("utf8");
  const libro = texto("xl/workbook.xml");
  const rels = texto("xl/_rels/workbook.xml.rels");
  if (!libro || !rels) throw new Error("El archivo no es un libro de Excel (.xlsx) válido.");

  const destinos = new Map<string, string>();
  for (const m of rels.matchAll(/<(?:\w+:)?Relationship\b([^>]*)\/?>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[1])?.[1];
    const target = /\bTarget="([^"]+)"/.exec(m[1])?.[1];
    if (id && target) destinos.set(id, rutaDe(target));
  }

  const compartidas: string[] = [];
  const sst = texto("xl/sharedStrings.xml");
  if (sst) for (const m of sst.matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)) compartidas.push(textoDe(m[1]));

  const hojas: Hoja[] = [];
  for (const m of libro.matchAll(/<(?:\w+:)?sheet\b([^>]*)\/?>/g)) {
    const nombre = decodificar(/\bname="([^"]*)"/.exec(m[1])?.[1] ?? "");
    const rid = /\br:id="([^"]+)"/.exec(m[1])?.[1] ?? /\bid="([^"]+)"/.exec(m[1])?.[1];
    const xml = rid ? texto(destinos.get(rid) ?? "") : undefined;
    const filas: string[][] = [];
    if (xml) {
      for (const f of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
        const numero = Number(/\br="(\d+)"/.exec(f[1])?.[1] ?? filas.length + 1);
        const fila: string[] = [];
        for (const c of (f[2] ?? "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
          const ref = /\br="([A-Z]+\d+)"/.exec(c[1])?.[1];
          const tipo = /\bt="(\w+)"/.exec(c[1])?.[1];
          const cuerpo = c[2] ?? "";
          const v = /<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/.exec(cuerpo)?.[1];
          let valor = "";
          if (tipo === "s") valor = compartidas[Number(v)] ?? "";
          else if (tipo === "inlineStr") valor = textoDe(cuerpo);
          else if (v !== undefined) valor = decodificar(v);
          fila[ref ? columna(ref) : fila.length] = valor;
        }
        filas[numero - 1] = Array.from(fila, (x) => x ?? "");
      }
    }
    hojas.push({ nombre, filas: Array.from(filas, (x) => x ?? []) });
  }
  return hojas;
}
