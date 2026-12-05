import { describe, expect, it } from "vitest";
import { calcularMovimientos } from "@/lib/distribucion";

// Identificadores ficticios: equipos A–D y posiciones P1–P4.
const actual = () =>
  new Map<string, string | null>([
    ["A", "P1"],
    ["B", "P2"],
    ["C", null],
    ["D", "P4"],
  ]);

describe("calcularMovimientos (distribución del mapa)", () => {
  it("mover a una posición vacía es un TRASLADO", () => {
    const r = calcularMovimientos(actual(), [{ estacionId: "A", posicionId: "P3" }]);
    expect(r).toEqual({ ok: true, movimientos: [{ estacionId: "A", desde: "P1", hacia: "P3", tipo: "TRASLADO" }] });
  });

  it("dos equipos que cambian de lugar entre sí forman un INTERCAMBIO", () => {
    const r = calcularMovimientos(actual(), [
      { estacionId: "A", posicionId: "P2" },
      { estacionId: "B", posicionId: "P1" },
    ]);
    expect(r.ok && r.movimientos.map((m) => m.tipo)).toEqual(["INTERCAMBIO", "INTERCAMBIO"]);
  });

  it("ubicar un equipo sin ubicación es una ASIGNACION", () => {
    const r = calcularMovimientos(actual(), [{ estacionId: "C", posicionId: "P3" }]);
    expect(r.ok && r.movimientos[0].tipo).toBe("ASIGNACION");
  });

  it("retirar del mapa es un RETIRO", () => {
    const r = calcularMovimientos(actual(), [{ estacionId: "D", posicionId: null }]);
    expect(r.ok && r.movimientos[0]).toEqual({ estacionId: "D", desde: "P4", hacia: null, tipo: "RETIRO" });
  });

  it("rechaza dejar dos equipos en la misma posición", () => {
    const r = calcularMovimientos(actual(), [{ estacionId: "C", posicionId: "P1" }]);
    expect(r).toEqual({ ok: false, error: "Dos equipos quedarían en la misma posición." });
  });

  it("permite ocupar una posición que otro equipo libera en el mismo guardado", () => {
    const r = calcularMovimientos(actual(), [
      { estacionId: "A", posicionId: null },
      { estacionId: "C", posicionId: "P1" },
    ]);
    expect(r.ok && r.movimientos.map((m) => m.tipo)).toEqual(["RETIRO", "ASIGNACION"]);
  });

  it("rechaza equipos ajenos al laboratorio o repetidos", () => {
    expect(calcularMovimientos(actual(), [{ estacionId: "Z", posicionId: "P3" }]).ok).toBe(false);
    expect(
      calcularMovimientos(actual(), [
        { estacionId: "A", posicionId: "P3" },
        { estacionId: "A", posicionId: "P2" },
      ]).ok,
    ).toBe(false);
  });

  it("un cambio que deja todo igual no genera movimientos", () => {
    const r = calcularMovimientos(actual(), [{ estacionId: "A", posicionId: "P1" }]);
    expect(r).toEqual({ ok: true, movimientos: [] });
  });
});
