import { describe, expect, it } from "vitest";
import { agregarUso, diasEntre } from "@/lib/reportes-uso";
import { rangoHonduras } from "@/lib/rango";

const rango = rangoHonduras("2026-12-03", "2026-12-04");
const hn = (fechaHoraLocal: string) => new Date(`${fechaHoraLocal}-06:00`);

describe("agregación de horas de uso (ACC-09)", () => {
  const registros = [
    { estacion: "EST-21", rol: "ESTUDIANTE", inicio: hn("2026-12-03T08:00:00"), fin: hn("2026-12-03T10:00:00") }, // 120 min
    { estacion: "EST-21", rol: "INGENIERO", inicio: hn("2026-12-03T23:30:00"), fin: hn("2026-12-04T00:30:00") }, // cruza la medianoche
    { estacion: "EST-22", rol: "ESTUDIANTE", inicio: hn("2026-12-04T09:15:00"), fin: hn("2026-12-04T09:45:00") }, // 30 min
    { estacion: "EST-23", rol: "ESTUDIANTE", inicio: hn("2026-12-01T09:00:00"), fin: hn("2026-12-01T10:00:00") }, // fuera del rango
  ];
  const r = agregarUso(registros, rango, ["EST-21", "EST-22", "EST-23", "EST-24"], diasEntre("2026-12-03", "2026-12-04"));

  it("suma totales solo dentro del rango", () => {
    expect(r.totalMinutos).toBe(120 + 60 + 30);
    expect(r.totalUsos).toBe(3);
  });

  it("ordena las estaciones de más a menos usada e incluye las que no se usaron", () => {
    expect(r.porEstacion.map((f) => [f.clave, f.minutos])).toEqual([["EST-21", 180], ["EST-22", 30], ["EST-23", 0], ["EST-24", 0]]);
  });

  it("reparte entre días un uso que cruza la medianoche (hora de Honduras)", () => {
    expect(r.porDia).toEqual([
      { clave: "2026-12-03", minutos: 150, usos: 2 },
      { clave: "2026-12-04", minutos: 60, usos: 1 },
    ]);
  });

  it("reparte por franja horaria", () => {
    const f = Object.fromEntries(r.porFranja.map((x) => [x.clave, x.minutos]));
    expect(f["08"]).toBe(60);
    expect(f["09"]).toBe(60 + 30);
    expect(f["23"]).toBe(30);
    expect(f["00"]).toBe(30);
  });

  it("agrupa por rol", () => {
    expect(r.porRol).toEqual([
      { clave: "ESTUDIANTE", minutos: 150, usos: 2 },
      { clave: "INGENIERO", minutos: 60, usos: 1 },
    ]);
  });

  it("recorta un uso que empezó antes del rango", () => {
    const x = agregarUso([{ estacion: "EST-21", rol: null, inicio: hn("2026-12-02T23:00:00"), fin: hn("2026-12-03T01:00:00") }], rango);
    expect(x.totalMinutos).toBe(60);
  });
});