import type { Hoja } from "./xlsx";

/**
 * Análisis del libro de inventario del laboratorio (sin acceso a la base de datos).
 *
 * Reglas (acordadas con el propietario del proyecto):
 *  - Los códigos se conservan EXACTAMENTE como aparecen. No se corrige nada automáticamente.
 *  - Se señalan (sin corregir) posibles confusiones O/0, I/1, S/5, prefijos incompletos,
 *    espacios y guiones irregulares, y códigos completos duplicados.
 *  - El código de caja y el del CPU pueden coincidir legítimamente: no es un error.
 *  - Un dato vacío NO significa que el componente falte: se registra como "pendiente".
 *  - Los cables adicionales son variables (0 a 4): solo se registran los que tienen código.
 *  - DP/N es un número de parte del fabricante: no identifica una unidad, no es único.
 *  - La hoja "Origen" es trazabilidad: no se importa como registros.
 */

export type NivelHallazgo = "error" | "advertencia" | "info";
export type Hallazgo = { nivel: NivelHallazgo; hoja: string; fila?: number; columna?: string; codigo?: string; mensaje: string };

export type TipoComp = "CPU" | "MONITOR" | "TECLADO" | "MOUSE" | "CABLE_ALIMENTACION" | "CABLE_ADICIONAL";

export type ComponentePlan = {
  clave: string;
  tipo: TipoComp;
  columna: string;
  descripcion: string;
  codigoPatrimonial: string | null;
  numeroSerie: string | null;
  numeroParte: string | null;
  pendiente: boolean;
  notaPendiente: string | null;
  /** Tiene código, pero el análisis encontró motivos para confirmarlo físicamente. */
  porVerificar: boolean;
  notaVerificacion: string | null;
};

export type EquipoPlan = {
  codigo: string;
  nombre: string;
  categoria: "LABORATORIO" | "PRACTICAS";
  numeroCaja: number | null;
  codigoPatrimonial: string | null;
  notas: string | null;
  procedencia: string;
  fila: number;
  componentes: ComponentePlan[];
};

export type MobiliarioPlan = { clave: string; codigoPatrimonial: string; numeroOriginal: number | null; procedencia: string; fila: number };

export type Analisis = {
  equipos: EquipoPlan[];
  mobiliario: MobiliarioPlan[];
  verificacion: { encabezados: string[]; filas: string[][] };
  filasOrigen: number;
  hallazgos: Hallazgo[];
  resumen: {
    cajas: number;
    equiposPracticas: number;
    componentes: number;
    componentesPendientes: number;
    componentesPorVerificar: number;
    sillas: number;
    errores: number;
    advertencias: number;
  };
};

export const HOJAS = {
  inventario: "Inventario ordenado",
  sillas: "Sillas",
  verificacion: "Verificación",
  origen: "Origen",
  practicas: "Equipos de prácticas",
} as const;

const ENC_INVENTARIO = ["N° caja", "Código de caja", "CPU", "Teclado", "Mouse", "Cable 1", "Cable 2", "Cable 3", "Cable 4", "Cable de poder", "Monitor", "Observaciones", "Fila origen"];
const ENC_SILLAS = ["N° original", "Código de silla", "Fila origen"];
const ENC_PRACTICAS = ["ID LabControl", "Equipo original", "CPU", "Monitor", "Teclado", "Mouse", "Categoría", "Área en mapa", "Cables y poder", "Observaciones"];

/** Comparación de encabezados tolerante a mayúsculas, espacios y "N°"/"Nº"/"N.º". */
export function normalizarEncabezado(s: string): string {
  return s
    .normalize("NFC")
    .replace(/n\s*[.°º]+\s*/gi, "n° ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const limpio = (s: string | undefined) => (s ?? "").replace(/ /g, " ").trim();

/** Código institucional de inventario: "Z-12345", "Y-67890", "INV. Z - 12345", "INV Z - 12 345". */
export function esCodigoInstitucional(c: string): boolean {
  return /^[A-Z]-\d{4,6}$/.test(c) || /^INV\.?\s*[A-Z]\s*-\s*\d[\d ]*$/.test(c);
}

/** Clasifica el contenido de una celda de código sin modificarlo. */
export function clasificarCodigo(valor: string): { codigoPatrimonial: string | null; numeroSerie: string | null; numeroParte: string | null } {
  const v = limpio(valor);
  if (!v) return { codigoPatrimonial: null, numeroSerie: null, numeroParte: null };
  const dpn = /^DP\s*\/\s*N\s*:?\s*(.+)$/i.exec(v);
  if (dpn) return { codigoPatrimonial: null, numeroSerie: null, numeroParte: dpn[1].trim() };
  if (esCodigoInstitucional(v)) return { codigoPatrimonial: v, numeroSerie: null, numeroParte: null };
  return { codigoPatrimonial: null, numeroSerie: v, numeroParte: null };
}

/* ---------------- Detección de ambigüedades (sin corregir) ---------------- */

const CONFUSIBLES: Record<string, string> = { O: "0", D: "0", Q: "0", I: "1", L: "1", S: "5", B: "8", Z: "2" };
const plegar = (s: string) => s.replace(/[ODQILSBZ]/g, (c) => CONFUSIBLES[c]);

function dominante(valores: string[]): string | null {
  const cuenta = new Map<string, number>();
  for (const v of valores) cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
  let mejor: string | null = null;
  let n = 0;
  for (const [v, c] of cuenta) if (c > n) [mejor, n] = [v, c];
  // Solo hay un patrón dominante si se repite (al menos 3 veces y más de la mitad).
  return mejor && n >= 3 && n > valores.length / 2 ? mejor : null;
}

/**
 * Compara los primeros segmentos de cada código (DP/N y planta del fabricante, p. ej.
 * "XX-0ABC12-XYZ00-123") con el patrón dominante de su columna.
 */
export function detectarAmbiguedades(codigos: { codigo: string; fila: number; columna: string }[], hoja: string): Hallazgo[] {
  const r: Hallazgo[] = [];
  const partes = codigos.map((c) => ({ ...c, seg: c.codigo.split("-") }));
  for (let i = 0; i < 4; i++) {
    const valores = partes.filter((p) => p.seg.length > i + 1).map((p) => p.seg[i]);
    const cuenta = new Map<string, number>();
    for (const v of valores) cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
    const dom = dominante(valores);
    for (const p of partes) {
      const s = p.seg[i];
      if (s === undefined || p.seg.length <= i + 1) continue;
      const n = cuenta.get(s) ?? 0;
      // Variante más frecuente que solo difiere por caracteres confundibles o por un prefijo.
      const parecida = [...cuenta.entries()].filter(([w, c]) => w !== s && c > n && c >= 2);
      const confusa = parecida.find(([w]) => w.length === s.length && plegar(w) === plegar(s));
      const incompleta = parecida.find(([w]) => w.length === s.length + 1 && w.endsWith(s));
      let mensaje: string | null = null;
      if (confusa) {
        mensaje = `Posible confusión de caracteres similares (O/0, I/1, S/5…) en «${s}»; en esta columna lo más frecuente es «${confusa[0]}». No se corrigió.`;
      } else if (incompleta) {
        mensaje = `Prefijo posiblemente incompleto «${s}»; en esta columna lo más frecuente es «${incompleta[0]}». No se corrigió.`;
      } else if (dom && s !== dom && i < 3 && s.length === dom.length && [...s].filter((c, k) => c !== dom[k]).length === 1) {
        mensaje = `Segmento «${s}» difiere en un carácter del habitual «${dom}». Verificar la etiqueta.`;
      }
      if (mensaje) r.push({ nivel: "advertencia", hoja, fila: p.fila, columna: p.columna, codigo: p.codigo, mensaje });
    }
  }
  for (const p of codigos) {
    if (/\s{2,}|--|\s-|-\s|^\s|\s$/.test(p.codigo) && !esCodigoInstitucional(p.codigo)) {
      r.push({ nivel: "advertencia", hoja, fila: p.fila, columna: p.columna, codigo: p.codigo, mensaje: "Espacios o guiones irregulares en el código. No se corrigió." });
    }
  }
  return r;
}

/* ---------------- Análisis del libro ---------------- */

function indiceEncabezados(fila: string[] | undefined, esperados: string[], hoja: string, hallazgos: Hallazgo[], obligatoria: boolean): Map<string, number> | null {
  const idx = new Map<string, number>();
  const presentes = (fila ?? []).map((c) => normalizarEncabezado(c));
  const faltan: string[] = [];
  for (const e of esperados) {
    const i = presentes.indexOf(normalizarEncabezado(e));
    if (i < 0) faltan.push(e);
    else idx.set(e, i);
  }
  if (faltan.length) {
    hallazgos.push({
      nivel: obligatoria ? "error" : "advertencia",
      hoja,
      fila: 1,
      mensaje: `Encabezados no encontrados: ${faltan.join(", ")}.${obligatoria ? " La hoja no se puede importar." : " La hoja se omite."}`,
    });
    return null;
  }
  return idx;
}

const SLOTS_CAJA: { columna: string; tipo: TipoComp; slot: string; obligatorio: boolean; descripcion: string }[] = [
  { columna: "CPU", tipo: "CPU", slot: "CPU", obligatorio: true, descripcion: "CPU" },
  { columna: "Teclado", tipo: "TECLADO", slot: "TECLADO", obligatorio: true, descripcion: "Teclado" },
  { columna: "Mouse", tipo: "MOUSE", slot: "MOUSE", obligatorio: true, descripcion: "Mouse" },
  { columna: "Cable 1", tipo: "CABLE_ADICIONAL", slot: "CABLE-1", obligatorio: false, descripcion: "Cable 1" },
  { columna: "Cable 2", tipo: "CABLE_ADICIONAL", slot: "CABLE-2", obligatorio: false, descripcion: "Cable 2" },
  { columna: "Cable 3", tipo: "CABLE_ADICIONAL", slot: "CABLE-3", obligatorio: false, descripcion: "Cable 3" },
  { columna: "Cable 4", tipo: "CABLE_ADICIONAL", slot: "CABLE-4", obligatorio: false, descripcion: "Cable 4" },
  { columna: "Cable de poder", tipo: "CABLE_ALIMENTACION", slot: "PODER", obligatorio: true, descripcion: "Cable de poder" },
  { columna: "Monitor", tipo: "MONITOR", slot: "MONITOR", obligatorio: true, descripcion: "Monitor" },
];

const SLOTS_PRACTICAS: { columna: string; tipo: TipoComp; slot: string; descripcion: string }[] = [
  { columna: "CPU", tipo: "CPU", slot: "CPU", descripcion: "CPU" },
  { columna: "Monitor", tipo: "MONITOR", slot: "MONITOR", descripcion: "Monitor" },
  { columna: "Teclado", tipo: "TECLADO", slot: "TECLADO", descripcion: "Teclado" },
  { columna: "Mouse", tipo: "MOUSE", slot: "MOUSE", descripcion: "Mouse" },
];

function componente(codigoEquipo: string, slot: string, tipo: TipoComp, columna: string, descripcion: string, valor: string, notaVacio: string): ComponentePlan {
  const c = clasificarCodigo(valor);
  const vacio = !c.codigoPatrimonial && !c.numeroSerie && !c.numeroParte;
  const pendiente = vacio || Boolean(c.numeroParte);
  return {
    clave: `inv:${codigoEquipo}:${slot}`,
    tipo,
    columna,
    descripcion,
    ...c,
    pendiente,
    notaPendiente: vacio ? notaVacio : c.numeroParte ? "Solo se conoce el número de parte (DP/N); confirmar código individual o serie." : null,
    porVerificar: false,
    notaVerificacion: null,
  };
}

/** Analiza el libro completo. No modifica nada: produce el plan y el informe de hallazgos. */
export function analizarInventario(hojas: Hoja[]): Analisis {
  const hallazgos: Hallazgo[] = [];
  const porNombre = new Map(hojas.map((h) => [normalizarEncabezado(h.nombre), h]));
  const hoja = (n: string) => porNombre.get(normalizarEncabezado(n));
  const equipos: EquipoPlan[] = [];
  const mobiliario: MobiliarioPlan[] = [];

  // ---- Inventario ordenado (obligatoria) ----
  const inv = hoja(HOJAS.inventario);
  if (!inv) hallazgos.push({ nivel: "error", hoja: HOJAS.inventario, mensaje: "No se encontró la hoja obligatoria «Inventario ordenado»." });
  const idx = inv ? indiceEncabezados(inv.filas[0], ENC_INVENTARIO, HOJAS.inventario, hallazgos, true) : null;
  const codigosAmbiguos: { codigo: string; fila: number; columna: string }[] = [];
  if (inv && idx) {
    const numeros = new Set<number>();
    const codigosCaja = new Set<string>();
    for (let f = 1; f < inv.filas.length; f++) {
      const fila = inv.filas[f] ?? [];
      const celda = (c: string) => limpio(fila[idx.get(c)!]);
      if (fila.every((c) => !limpio(c))) continue;
      const nFila = f + 1;
      const textoNumero = celda("N° caja");
      const numero = /^\d+$/.test(textoNumero) ? Number(textoNumero) : null;
      const codigoCaja = celda("Código de caja");
      if (numero === null) {
        hallazgos.push({ nivel: "error", hoja: inv.nombre, fila: nFila, columna: "N° caja", codigo: textoNumero, mensaje: "Número de caja vacío o no numérico: la fila no se importa." });
        continue;
      }
      if (numeros.has(numero)) {
        hallazgos.push({ nivel: "error", hoja: inv.nombre, fila: nFila, columna: "N° caja", codigo: String(numero), mensaje: "Número de caja repetido: la fila no se importa." });
        continue;
      }
      numeros.add(numero);
      if (!codigoCaja) hallazgos.push({ nivel: "advertencia", hoja: inv.nombre, fila: nFila, columna: "Código de caja", mensaje: "Caja sin código de inventario: queda pendiente." });
      else if (codigosCaja.has(codigoCaja)) {
        hallazgos.push({ nivel: "error", hoja: inv.nombre, fila: nFila, columna: "Código de caja", codigo: codigoCaja, mensaje: "Código de caja duplicado: la fila no se importa." });
        continue;
      } else codigosCaja.add(codigoCaja);

      const codigo = `CAJA-${numero}`;
      const obs = celda("Observaciones");
      const origen = celda("Fila origen");
      const componentes: ComponentePlan[] = [];
      for (const s of SLOTS_CAJA) {
        const valor = celda(s.columna);
        if (!valor && !s.obligatorio) continue;
        const nota = s.tipo === "MONITOR" ? "Monitor pendiente de registrar su código." : `${s.descripcion} sin código en el inventario: completar tras revisión física (no implica ausencia).`;
        const c = componente(codigo, s.slot, s.tipo, s.columna, s.descripcion, valor, nota);
        componentes.push(c);
        if (valor && !esCodigoInstitucional(valor)) codigosAmbiguos.push({ codigo: valor, fila: nFila, columna: s.columna.startsWith("Cable ") && s.columna !== "Cable de poder" ? "Cables 1–4" : s.columna });
        if (!valor && s.obligatorio && s.tipo !== "MONITOR") {
          hallazgos.push({ nivel: "advertencia", hoja: inv.nombre, fila: nFila, columna: s.columna, mensaje: `Caja ${numero}: ${s.descripcion.toLowerCase()} sin código (se registra como pendiente).` });
        }
      }
      const cpu = componentes.find((c) => c.tipo === "CPU");
      const codCpu = cpu?.codigoPatrimonial ?? cpu?.numeroSerie ?? null;
      if (codCpu && codigoCaja && codCpu !== codigoCaja) {
        hallazgos.push({ nivel: "info", hoja: inv.nombre, fila: nFila, columna: "CPU", codigo: codCpu, mensaje: `El código del CPU difiere del código de caja (${codigoCaja}). Se conservan ambos.` });
      }
      equipos.push({
        codigo,
        nombre: `Caja ${numero}`,
        categoria: "LABORATORIO",
        numeroCaja: numero,
        codigoPatrimonial: codigoCaja || null,
        notas: obs || null,
        procedencia: `Inventario Excel · hoja «${inv.nombre}» fila ${nFila}${origen ? ` · fila origen ${origen}` : ""}`,
        fila: nFila,
        componentes,
      });
    }
    // Ambigüedades por columna (los cables 1–4 se analizan juntos).
    const columnas = new Map<string, typeof codigosAmbiguos>();
    for (const c of codigosAmbiguos) columnas.set(c.columna, [...(columnas.get(c.columna) ?? []), c]);
    for (const lista of columnas.values()) hallazgos.push(...detectarAmbiguedades(lista, inv.nombre));
  }

  // ---- Equipos de prácticas (opcional) ----
  const pr = hoja(HOJAS.practicas);
  const idxPr = pr ? indiceEncabezados(pr.filas[0], ENC_PRACTICAS, HOJAS.practicas, hallazgos, false) : null;
  if (pr && idxPr) {
    for (let f = 1; f < pr.filas.length; f++) {
      const fila = pr.filas[f] ?? [];
      const celda = (c: string) => limpio(fila[idxPr.get(c)!]);
      const id = celda("ID LabControl");
      if (!/^PR-\d{2}$/.test(id)) continue; // filas de notas o vacías
      const componentes = SLOTS_PRACTICAS.map((s) =>
        componente(id, s.slot, s.tipo, s.columna, s.descripcion, celda(s.columna), `${s.descripcion} sin código en el inventario de prácticas.`),
      );
      // El libro no trae los códigos de cables de los equipos de prácticas (hoja «Verificación»:
      // pendiente). El cable de poder queda como componente pendiente de registrar; los cables
      // adicionales, cuya cantidad se desconoce, se agregan desde la ficha cuando se verifiquen.
      componentes.push(
        componente(id, "PODER", "CABLE_ALIMENTACION", "Cables y poder", "Cable de poder", "", "Código del cable de poder no incluido en el inventario de origen: registrar tras revisión física."),
      );
      const cpu = componentes.find((c) => c.tipo === "CPU");
      const cables = celda("Cables y poder");
      const obs = [celda("Observaciones"), cables ? `Cables y poder: ${cables}.` : ""].filter(Boolean).join(" · ");
      equipos.push({
        codigo: id,
        nombre: `${id} · ${celda("Equipo original") || "Equipo de prácticas"}`,
        categoria: "PRACTICAS",
        numeroCaja: null,
        codigoPatrimonial: cpu?.codigoPatrimonial ?? null,
        notas: obs || null,
        procedencia: `Inventario Excel · hoja «${pr.nombre}» fila ${f + 1}`,
        fila: f + 1,
        componentes,
      });
    }
  } else if (!pr) {
    hallazgos.push({ nivel: "info", hoja: HOJAS.practicas, mensaje: "El libro no contiene la hoja de equipos de prácticas." });
  }

  // ---- Sillas (opcional) ----
  const si = hoja(HOJAS.sillas);
  const idxSi = si ? indiceEncabezados(si.filas[0], ENC_SILLAS, HOJAS.sillas, hallazgos, false) : null;
  if (si && idxSi) {
    const vistos = new Set<string>();
    for (let f = 1; f < si.filas.length; f++) {
      const fila = si.filas[f] ?? [];
      const celda = (c: string) => limpio(fila[idxSi.get(c)!]);
      const codigo = celda("Código de silla");
      const num = celda("N° original");
      if (!codigo && !num) continue;
      if (!codigo) {
        hallazgos.push({ nivel: "advertencia", hoja: si.nombre, fila: f + 1, mensaje: "Silla sin código: no se importa." });
        continue;
      }
      if (vistos.has(codigo)) {
        hallazgos.push({ nivel: "error", hoja: si.nombre, fila: f + 1, codigo, mensaje: "Código de silla duplicado: no se importa." });
        continue;
      }
      vistos.add(codigo);
      const origen = celda("Fila origen");
      mobiliario.push({
        clave: `inv:SILLA:${codigo}`,
        codigoPatrimonial: codigo,
        numeroOriginal: /^\d+$/.test(num) ? Number(num) : null,
        procedencia: `Inventario Excel · hoja «${si.nombre}» fila ${f + 1}${origen ? ` · fila origen ${origen}` : ""}`,
        fila: f + 1,
      });
    }
  }

  // ---- Duplicados de códigos completos (entre todas las hojas) ----
  const usos = new Map<string, string[]>();
  const anotar = (codigo: string | null, donde: string) => {
    if (codigo) usos.set(codigo, [...(usos.get(codigo) ?? []), donde]);
  };
  for (const e of equipos) for (const c of e.componentes) anotar(c.codigoPatrimonial ?? c.numeroSerie, `${e.codigo} ${c.descripcion}`);
  for (const m of mobiliario) anotar(m.codigoPatrimonial, `Silla fila ${m.fila}`);
  for (const [codigo, donde] of usos) {
    if (donde.length > 1) hallazgos.push({ nivel: "advertencia", hoja: "(todas)", codigo, mensaje: `Código completo repetido en: ${donde.join("; ")}.` });
  }

  // ---- Verificación (se conserva como referencia) y Origen (solo trazabilidad) ----
  const ver = hoja(HOJAS.verificacion);
  const verificacion = { encabezados: (ver?.filas[0] ?? []).map(limpio), filas: (ver?.filas.slice(1) ?? []).filter((f) => f.some((c) => limpio(c))).map((f) => f.map(limpio)) };
  const ori = hoja(HOJAS.origen);
  const filasOrigen = ori ? ori.filas.filter((f) => f.some((c) => limpio(c))).length : 0;
  if (ori) hallazgos.push({ nivel: "info", hoja: ori.nombre, mensaje: `Hoja de origen conservada como trazabilidad (${filasOrigen} filas con datos); no se importa como registros.` });

  marcarPorVerificar(equipos, hallazgos, verificacion);

  const componentes = equipos.flatMap((e) => e.componentes);
  return {
    equipos,
    mobiliario,
    verificacion,
    filasOrigen,
    hallazgos,
    resumen: {
      cajas: equipos.filter((e) => e.categoria === "LABORATORIO").length,
      equiposPracticas: equipos.filter((e) => e.categoria === "PRACTICAS").length,
      componentes: componentes.length,
      componentesPendientes: componentes.filter((c) => c.pendiente).length,
      componentesPorVerificar: componentes.filter((c) => c.porVerificar).length,
      sillas: mobiliario.length,
      errores: hallazgos.filter((h) => h.nivel === "error").length,
      advertencias: hallazgos.filter((h) => h.nivel === "advertencia").length,
    },
  };
}

/**
 * «Pendiente de verificación»: el código existe, pero el análisis advirtió una posible confusión
 * de caracteres, un prefijo incompleto o un formato que la hoja «Verificación» pide confirmar.
 * No se corrige nada: solo se marca para revisión física.
 */
function marcarPorVerificar(equipos: EquipoPlan[], hallazgos: Hallazgo[], verificacion: { encabezados: string[]; filas: string[][] }) {
  const motivos = new Map<string, string[]>();
  for (const h of hallazgos) {
    if (h.nivel !== "advertencia" || !h.codigo) continue;
    motivos.set(h.codigo, [...(motivos.get(h.codigo) ?? []), h.mensaje.replace(/ No se corrigió\.$/, "")]);
  }
  for (const e of equipos) {
    for (const c of e.componentes) {
      const codigo = c.codigoPatrimonial ?? c.numeroSerie;
      const m = codigo ? motivos.get(codigo) : undefined;
      if (m?.length) {
        c.porVerificar = true;
        c.notaVerificacion = [...new Set(m)].join(" ").slice(0, 300);
      }
    }
  }
  // Filas de tipo «Formato» de la hoja Verificación: el código se extrajo de un texto y hay que confirmar la etiqueta.
  const iTipo = verificacion.encabezados.findIndex((x) => normalizarEncabezado(x) === normalizarEncabezado("Tipo"));
  const iCaja = verificacion.encabezados.findIndex((x) => normalizarEncabezado(x) === normalizarEncabezado("Caja"));
  const iElem = verificacion.encabezados.findIndex((x) => normalizarEncabezado(x) === normalizarEncabezado("Elemento"));
  const iAccion = verificacion.encabezados.findIndex((x) => /acci/i.test(x));
  if (iTipo < 0 || iCaja < 0 || iElem < 0) return;
  for (const fila of verificacion.filas) {
    if (normalizarEncabezado(fila[iTipo] ?? "") !== normalizarEncabezado("Formato")) continue;
    const caja = /^\d+$/.test(fila[iCaja] ?? "") ? `CAJA-${fila[iCaja]}` : fila[iCaja];
    const equipo = equipos.find((e) => e.codigo === caja);
    const tipo = /cpu/i.test(fila[iElem] ?? "") ? "CPU" : null;
    const c = equipo?.componentes.find((x) => x.tipo === tipo && (x.codigoPatrimonial || x.numeroSerie));
    if (c) {
      c.porVerificar = true;
      c.notaVerificacion = `Hoja «Verificación»: ${fila[iAccion] ?? "confirmar etiqueta"}`.slice(0, 300);
    }
  }
}
