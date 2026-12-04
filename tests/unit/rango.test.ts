import { describe, expect, it } from "vitest";
import { celdaCsv, esFechaISO, fechaHonduras, generarCsv, leerRango, minutosEntre, rangoHonduras, sumarDias } from "@/lib/rango";

describe("días en hora de Honduras (ACC-08)", () => {
  it("un día local va de las 06:00 UTC a las 06:00 UTC del día siguiente", () => {
    const { inicio, fin } = rangoHonduras("2026-12-04", "2026-12-04");
    expect(inicio.toISOString()).toBe("2026-12-04T06:00:00.000Z");
    expect(fin.toISOString()).toBe("2026-12-05T06:00:00.000Z");
  });

  it("el cambio de fecha local: 23:30 en Honduras ya es el día siguiente en UTC", () => {
    expect(fechaHonduras(new Date("2026-12-04T05:30:00Z"))).toBe("2026-12-03");
    expect(fechaHonduras(new Date("2026-12-04T06:00:00Z"))).toBe("2026-12-04");
    const { inicio, fin } = rangoHonduras("2026-12-03", "2026-12-03");
    const uso = new Date("2026-12-04T05:30:00Z"); // 3 dic, 23:30 en Honduras
    expect(uso >= inicio && uso < fin).toBe(true);
  });

  it("valida y normaliza el rango", () => {
    expect(esFechaISO("2026-02-30")).toBe(false);
    expect(esFechaISO("2026-12-04")).toBe(true);
    expect(leerRango(undefined, undefined, "2026-12-04")).toEqual({ desde: "2026-11-28", hasta: "2026-12-04" });
    expect(leerRango("2026-12-10", "2026-12-01", "2026-12-04")).toEqual({ desde: "2026-12-01", hasta: "2026-12-10" });
    expect(leerRango("basura", "2026-12-04", "2026-12-20", 1)).toEqual({ desde: "2026-12-04", hasta: "2026-12-04" });
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("calcula la duración en minutos", () => {
    expect(minutosEntre(new Date("2026-12-04T14:00:00Z"), new Date("2026-12-04T15:45:00Z"))).toBe(105);
    expect(minutosEntre(new Date("2026-12-04T15:00:00Z"), new Date("2026-12-04T14:00:00Z"))).toBe(0);
  });
});

describe("exportación CSV", () => {
  it("escapa comillas, comas y saltos de línea", () => {
    expect(celdaCsv('dijo "hola", y salió')).toBe('"dijo ""hola"", y salió"');
    expect(celdaCsv(null)).toBe("");
  });

  it("neutraliza fórmulas (inyección en Excel)", () => {
    expect(celdaCsv("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(celdaCsv("-5")).toBe("'-5");
  });

  it("incluye BOM y CRLF", () => {
    const csv = generarCsv(["a", "b"], [[1, "x"]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toBe("\uFEFFa,b\r\n1,x\r\n");
  });
});