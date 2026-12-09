import { describe, expect, it } from "vitest";
import { leerLibro } from "@/lib/importacion/xlsx";
import { analizarInventario, clasificarCodigo, esCodigoInstitucional, HOJAS } from "@/lib/importacion/inventario";
import { xlsxSintetico } from "../utilidades/xlsx-sintetico";

/*
 * Todos los códigos de este archivo son FICTICIOS (prefijo Z- y series inventadas): el
 * inventario institucional real nunca se versiona ni se usa en pruebas públicas.
 */
const ENC = ["N° caja", "Código de caja", "CPU", "Teclado", "Mouse", "Cable 1", "Cable 2", "Cable 3", "Cable 4", "Cable de poder", "Monitor", "Observaciones", "Fila origen"];
const fila = (n: number, teclado: string, mouse: string, extra: Partial<Record<string, string>> = {}) => {
  const v: Record<string, string> = {
    "N° caja": String(n),
    "Código de caja": `Z-0001${n}`,
    CPU: `Z-0001${n}`, // el CPU puede compartir el código de la caja: es legítimo
    Teclado: teclado,
    Mouse: mouse,
    "Cable de poder": `PW${n}000`,
    ...extra,
  };
  return ENC.map((h) => v[h] ?? "");
};

function libro() {
  return xlsxSintetico([
    {
      nombre: HOJAS.inventario,
      filas: [
        ENC,
        fila(11, "CN-0F2X3K-LO300-A1", "CN-00ABCD-LO300-B1", { "Cable 1": "HDMI-001" }),
        fila(12, "CN-0F2X3K-LO300-A2", "CN-00ABCD-LO300-B2"),
        fila(13, "CN-0F2X3K-LO300-A3", "CN-00ABCD-LO300-B3", { Mouse: "CN-00ABCD-LO300-B3", Monitor: "Z-000999" }),
        fila(14, "CN-0F2X3K-L0300-A4", "CN-0ABCD-LO300-B4", { Teclado: "CN-0F2X3K-L0300-A4", "Cable de poder": "DP/N 0XYZ12" }),
        fila(15, "", "CN-00ABCD-LO300-B5"),
      ],
    },
    {
      nombre: HOJAS.practicas,
      filas: [
        ["ID LabControl", "Equipo original", "CPU", "Monitor", "Teclado", "Mouse", "Categoría", "Área en mapa", "Cables y poder", "Observaciones"],
        ["PR-01", "Equipo A", "INV. Z - 12345", "", "TK-1", "MS-1", "Prácticas", "Prácticas", "2 cables", ""],
        ["Nota: fila informativa", "", "", "", "", "", "", "", "", ""],
      ],
    },
    { nombre: HOJAS.sillas, filas: [["N° original", "Código de silla", "Fila origen"], ["1", "Z-50001", "3"], ["2", "Z-50001", "4"], ["3", "", "5"]] },
  ]);
}

describe("lector .xlsx propio", () => {
  it("lee las hojas y celdas de un libro sintético", () => {
    const hojas = leerLibro(libro());
    expect(hojas.map((h) => h.nombre)).toEqual([HOJAS.inventario, HOJAS.practicas, HOJAS.sillas]);
    expect(hojas[0].filas[1][0]).toBe("11");
    expect(hojas[0].filas[1][5]).toBe("HDMI-001");
  });

  it("rechaza un archivo que no es .xlsx", () => {
    expect(() => leerLibro(Buffer.from("no es un zip"))).toThrow(/no es un libro/i);
  });
});

describe("clasificación de códigos (sin corregir)", () => {
  it("distingue código institucional, número de parte y serie", () => {
    expect(esCodigoInstitucional("Z-16541")).toBe(true);
    expect(esCodigoInstitucional("INV. Z - 12345")).toBe(true);
    expect(clasificarCodigo("DP/N 0XYZ12")).toEqual({ codigoPatrimonial: null, numeroSerie: null, numeroParte: "0XYZ12" });
    expect(clasificarCodigo("CN-0F2X3K-LO300-A1").numeroSerie).toBe("CN-0F2X3K-LO300-A1");
  });
});

describe("analizarInventario", () => {
  const a = analizarInventario(leerLibro(libro()));

  it("crea un equipo por caja con código estable y los equipos de prácticas aparte", () => {
    expect(a.equipos.filter((e) => e.categoria === "LABORATORIO").map((e) => e.codigo)).toEqual(["CAJA-11", "CAJA-12", "CAJA-13", "CAJA-14", "CAJA-15"]);
    const pr = a.equipos.find((e) => e.codigo === "PR-01");
    expect(pr?.categoria).toBe("PRACTICAS");
    expect(pr?.codigoPatrimonial).toBe("INV. Z - 12345");
  });

  it("conserva los códigos EXACTOS aunque parezcan erróneos", () => {
    const c14 = a.equipos.find((e) => e.codigo === "CAJA-14")!;
    expect(c14.componentes.find((c) => c.tipo === "TECLADO")?.numeroSerie).toBe("CN-0F2X3K-L0300-A4");
    expect(c14.componentes.find((c) => c.tipo === "MOUSE")?.numeroSerie).toBe("CN-0ABCD-LO300-B4");
  });

  it("señala confusiones O/0 y prefijos incompletos como advertencias", () => {
    const msj = a.hallazgos.filter((h) => h.nivel === "advertencia").map((h) => `${h.codigo} ${h.mensaje}`);
    expect(msj.some((m) => m.startsWith("CN-0F2X3K-L0300-A4") && /confusión/.test(m))).toBe(true);
    expect(msj.some((m) => m.startsWith("CN-0ABCD-LO300-B4") && /incompleto/.test(m))).toBe(true);
  });

  it("registra monitores y componentes sin código como pendientes, y el DP/N como pendiente", () => {
    const c11 = a.equipos.find((e) => e.codigo === "CAJA-11")!;
    expect(c11.componentes.find((c) => c.tipo === "MONITOR")?.pendiente).toBe(true);
    expect(a.equipos.find((e) => e.codigo === "CAJA-13")!.componentes.find((c) => c.tipo === "MONITOR")?.pendiente).toBe(false);
    expect(a.equipos.find((e) => e.codigo === "CAJA-15")!.componentes.find((c) => c.tipo === "TECLADO")?.pendiente).toBe(true);
    const poder = a.equipos.find((e) => e.codigo === "CAJA-14")!.componentes.find((c) => c.tipo === "CABLE_ALIMENTACION");
    expect(poder).toMatchObject({ numeroParte: "0XYZ12", pendiente: true });
  });

  it("los cables adicionales son variables: solo se crean los que tienen código", () => {
    const cables = (n: number) => a.equipos.find((e) => e.codigo === `CAJA-${n}`)!.componentes.filter((c) => c.tipo === "CABLE_ADICIONAL").length;
    expect(cables(11)).toBe(1);
    expect(cables(12)).toBe(0);
  });

  it("el CPU con el mismo código de la caja no genera advertencia", () => {
    expect(a.hallazgos.some((h) => /CPU difiere/.test(h.mensaje))).toBe(false);
  });

  it("sillas: detecta duplicados y vacías sin inventar códigos", () => {
    expect(a.mobiliario.map((m) => m.codigoPatrimonial)).toEqual(["Z-50001"]);
    expect(a.hallazgos.some((h) => h.hoja === HOJAS.sillas && /duplicado/.test(h.mensaje))).toBe(true);
    expect(a.hallazgos.some((h) => h.hoja === HOJAS.sillas && /sin código/.test(h.mensaje))).toBe(true);
  });

  it("las claves de importación son estables (base de la idempotencia)", () => {
    const otra = analizarInventario(leerLibro(libro()));
    const claves = (x: typeof a) => x.equipos.flatMap((e) => e.componentes.map((c) => c.clave));
    expect(claves(otra)).toEqual(claves(a));
    expect(new Set(claves(a)).size).toBe(claves(a).length);
  });

  it("sin la hoja obligatoria produce un error y no planifica equipos", () => {
    const r = analizarInventario([{ nombre: "Otra", filas: [["x"]] }]);
    expect(r.resumen.errores).toBeGreaterThan(0);
    expect(r.equipos).toHaveLength(0);
  });
});
