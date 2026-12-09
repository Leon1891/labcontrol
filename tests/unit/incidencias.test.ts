import { describe, expect, it } from "vitest";
import {
  asignacionSchema,
  cambioEstadoSchema,
  comentarioSchema,
  estaActiva,
  estadosPrevios,
  inicioDeDia,
  limitesDia,
  puedeTransicionar,
} from "../../src/lib/incidencias";

const ID = "3f2b8c1e-5d4a-4b7e-9c10-0a1b2c3d4e5f";

describe("transiciones de incidencias", () => {
  it("permite ABIERTA → EN_PROCESO → RESUELTA", () => {
    expect(puedeTransicionar("ABIERTA", "EN_PROCESO")).toBe(true);
    expect(puedeTransicionar("EN_PROCESO", "RESUELTA")).toBe(true);
  });

  it("permite resolver directamente desde ABIERTA", () => {
    expect(puedeTransicionar("ABIERTA", "RESUELTA")).toBe(true);
  });

  it("no permite retroceder ni reabrir", () => {
    expect(puedeTransicionar("EN_PROCESO", "ABIERTA")).toBe(false);
    expect(puedeTransicionar("RESUELTA", "ABIERTA")).toBe(false);
    expect(puedeTransicionar("RESUELTA", "EN_PROCESO")).toBe(false);
  });

  it("no permite repetir el mismo estado", () => {
    expect(puedeTransicionar("ABIERTA", "ABIERTA")).toBe(false);
    expect(puedeTransicionar("EN_PROCESO", "EN_PROCESO")).toBe(false);
  });

  it("calcula los estados previos válidos de cada destino", () => {
    expect(estadosPrevios("EN_PROCESO")).toEqual(["ABIERTA"]);
    expect(estadosPrevios("RESUELTA")).toEqual(["ABIERTA", "EN_PROCESO"]);
  });

  it("solo RESUELTA deja de bloquear la estación", () => {
    expect(estaActiva("ABIERTA")).toBe(true);
    expect(estaActiva("EN_PROCESO")).toBe(true);
    expect(estaActiva("RESUELTA")).toBe(false);
  });
});

describe("cambioEstadoSchema", () => {
  it("acepta pasar a EN_PROCESO sin detalle", () => {
    expect(cambioEstadoSchema.safeParse({ incidenciaId: ID, estado: "EN_PROCESO" }).success).toBe(true);
  });

  it("exige describir la reparación al resolver", () => {
    const r = cambioEstadoSchema.safeParse({ incidenciaId: ID, estado: "RESUELTA" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.path).toEqual(["detalle"]);
  });

  it("rechaza un detalle demasiado corto al resolver", () => {
    expect(cambioEstadoSchema.safeParse({ incidenciaId: ID, estado: "RESUELTA", detalle: "ok" }).success).toBe(false);
  });

  it("acepta resolver con detalle válido", () => {
    expect(
      cambioEstadoSchema.safeParse({ incidenciaId: ID, estado: "RESUELTA", detalle: "Cambio de fuente de poder" }).success,
    ).toBe(true);
  });

  it("rechaza estados que no se pueden pedir desde la interfaz", () => {
    expect(cambioEstadoSchema.safeParse({ incidenciaId: ID, estado: "ABIERTA" }).success).toBe(false);
  });

  it("rechaza un identificador que no es UUID", () => {
    expect(cambioEstadoSchema.safeParse({ incidenciaId: "123", estado: "EN_PROCESO" }).success).toBe(false);
  });
});

describe("comentarioSchema", () => {
  it("recorta espacios y acepta texto válido", () => {
    const r = comentarioSchema.safeParse({ incidenciaId: ID, comentario: "  Se pidió la pieza  " });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.comentario).toBe("Se pidió la pieza");
  });

  it("rechaza comentarios vacíos o solo espacios", () => {
    expect(comentarioSchema.safeParse({ incidenciaId: ID, comentario: "   " }).success).toBe(false);
  });

  it("rechaza comentarios de más de 1000 caracteres", () => {
    expect(comentarioSchema.safeParse({ incidenciaId: ID, comentario: "a".repeat(1001) }).success).toBe(false);
  });
});

describe("asignacionSchema", () => {
  it("convierte la cadena vacía en null (sin asignar)", () => {
    const r = asignacionSchema.safeParse({ incidenciaId: ID, asignadaAId: "" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.asignadaAId).toBeNull();
  });

  it("acepta un UUID de persona", () => {
    const r = asignacionSchema.safeParse({ incidenciaId: ID, asignadaAId: ID });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.asignadaAId).toBe(ID);
  });

  it("rechaza valores que no son UUID", () => {
    expect(asignacionSchema.safeParse({ incidenciaId: ID, asignadaAId: "juan" }).success).toBe(false);
  });
});

describe("filtro por día de Honduras", () => {
  it("el día comienza a las 06:00 UTC (UTC-6)", () => {
    expect(inicioDeDia("2026-12-05")?.toISOString()).toBe("2026-12-05T06:00:00.000Z");
  });

  it("rechaza fechas inexistentes o mal escritas", () => {
    expect(inicioDeDia("2026-02-31")).toBeNull();
    expect(inicioDeDia("2026-13-01")).toBeNull();
    expect(inicioDeDia("05/12/2026")).toBeNull();
    expect(inicioDeDia("")).toBeNull();
    expect(inicioDeDia(undefined)).toBeNull();
  });

  it("un solo día incluye hasta el final de ese día local", () => {
    const r = limitesDia("2026-12-05", "2026-12-05");
    expect(r?.gte?.toISOString()).toBe("2026-12-05T06:00:00.000Z");
    expect(r?.lt?.toISOString()).toBe("2026-12-06T06:00:00.000Z");
  });

  it("acepta solo un extremo", () => {
    expect(limitesDia("2026-12-05")).toEqual({ gte: new Date("2026-12-05T06:00:00.000Z") });
    expect(limitesDia(undefined, "2026-12-05")).toEqual({ lt: new Date("2026-12-06T06:00:00.000Z") });
  });

  it("sin fechas válidas no filtra", () => {
    expect(limitesDia()).toBeUndefined();
    expect(limitesDia("x", "y")).toBeUndefined();
  });
});
