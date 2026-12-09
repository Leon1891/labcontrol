import { describe, expect, it } from "vitest";
import { cambiosDesdeCaptura, capturaSchema, valorUtil } from "@/lib/hardware";

/** Captura sintética mínima (formato del script 1.0). */
const captura = (equipo: { fabricante?: string | null; modelo?: string | null; numeroSerie?: string | null }) =>
  capturaSchema.parse({
    formato: "labcontrol-hardware",
    version: "1.0",
    equipo: { fabricante: null, modelo: null, nombre: "PC-SINTETICA", numeroSerie: null, tipoSistema: null, ...equipo },
    procesadores: [],
    memoria: { totalBytes: null, modulos: [] },
    discos: [],
    graficas: [],
    placaBase: { fabricante: null, producto: null, numeroSerie: null },
    bios: { fabricante: null, version: null, fechaLanzamiento: null, numeroSerie: null },
    sistemaOperativo: { nombre: null, version: null, compilacion: null, arquitectura: null },
    noDisponible: [],
  });

const vacio = { fabricante: null, modelo: null, numeroSerie: null };

describe("asignar a la ficha los datos de una captura", () => {
  it("completa fabricante, modelo y número de serie de un equipo sin datos", () => {
    const r = cambiosDesdeCaptura(vacio, captura({ fabricante: "Marca X", modelo: "Modelo Y", numeroSerie: "SERIE-SINTETICA-1" }));
    expect(r.conflictoSerie).toBe(false);
    expect(r.cambios.map((c) => [c.campo, c.nuevo])).toEqual([
      ["fabricante", "Marca X"],
      ["modelo", "Modelo Y"],
      ["numeroSerie", "SERIE-SINTETICA-1"],
    ]);
  });

  it("no propone cambios si la ficha ya coincide (sin distinguir mayúsculas ni espacios)", () => {
    const r = cambiosDesdeCaptura({ fabricante: "marca x", modelo: "Modelo Y ", numeroSerie: "serie-sintetica-1" }, captura({ fabricante: "Marca X", modelo: "Modelo Y", numeroSerie: "SERIE-SINTETICA-1" }));
    expect(r).toEqual({ cambios: [], conflictoSerie: false });
  });

  it("no asigna nada si el número de serie detectado es distinto del registrado", () => {
    const r = cambiosDesdeCaptura({ fabricante: null, modelo: null, numeroSerie: "SERIE-A" }, captura({ fabricante: "Marca X", numeroSerie: "SERIE-B" }));
    expect(r).toEqual({ cambios: [], conflictoSerie: true });
  });

  it("actualiza fabricante y modelo sin tocar un número de serie registrado si la captura no trae serie", () => {
    const r = cambiosDesdeCaptura({ fabricante: "Antiguo", modelo: null, numeroSerie: "SERIE-A" }, captura({ fabricante: "Marca X", modelo: "Modelo Y" }));
    expect(r.conflictoSerie).toBe(false);
    expect(r.cambios.map((c) => c.campo)).toEqual(["fabricante", "modelo"]);
    expect(r.cambios[0]).toMatchObject({ actual: "Antiguo", nuevo: "Marca X" });
  });

  it.each(["To be filled by O.E.M.", "Default string", "System Serial Number", "System Product Name", "Not Applicable", "0000000", "None", "N/A"])(
    "ignora el valor de relleno de la BIOS «%s»",
    (v) => {
      expect(valorUtil(v)).toBeNull();
      expect(cambiosDesdeCaptura(vacio, captura({ fabricante: v, modelo: v, numeroSerie: v })).cambios).toEqual([]);
    },
  );
});
