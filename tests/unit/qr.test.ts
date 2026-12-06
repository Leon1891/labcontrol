import { describe, expect, it } from "vitest";
import { esCidrValido, esTokenRegistroValido, ipEnRed, ipPermitida, segundosRestantes, tokenRegistro, ventanaDe } from "@/lib/qr";
import { nombreDesdeCorreo } from "@/lib/correo";

const SECRETO = "s".repeat(40);
const S = 60; // segundos por ventana
// Reloj simulado: 4 de diciembre de 2026, 10:00:00 UTC (inicio exacto de una ventana).
const T0 = Date.UTC(2026, 11, 4, 10, 0, 0);

describe("QR rotativo (ACC-04)", () => {
  it("el token de la ventana actual es válido", () => {
    expect(esTokenRegistroValido(tokenRegistro(SECRETO, T0, S), SECRETO, T0 + 30_000, S)).toBe(true);
  });

  it("se acepta la ventana anterior (tolerancia) pero no la anterior a esa", () => {
    const t = tokenRegistro(SECRETO, T0, S);
    expect(esTokenRegistroValido(t, SECRETO, T0 + 61_000, S)).toBe(true);
    expect(esTokenRegistroValido(t, SECRETO, T0 + 121_000, S)).toBe(false);
  });

  it("el token cambia de una ventana a otra", () => {
    expect(tokenRegistro(SECRETO, T0, S)).not.toBe(tokenRegistro(SECRETO, T0 + 60_000, S));
    expect(ventanaDe(T0 + 59_999, S)).toBe(ventanaDe(T0, S));
  });

  it("un token del futuro no se acepta", () => {
    expect(esTokenRegistroValido(tokenRegistro(SECRETO, T0 + 120_000, S), SECRETO, T0, S)).toBe(false);
  });

  it("sin token, manipulado o firmado con otro secreto → rechazado", () => {
    const t = tokenRegistro(SECRETO, T0, S);
    expect(esTokenRegistroValido("", SECRETO, T0, S)).toBe(false);
    expect(esTokenRegistroValido(t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"), SECRETO, T0, S)).toBe(false);
    expect(esTokenRegistroValido(t + "x", SECRETO, T0, S)).toBe(false);
    expect(esTokenRegistroValido(tokenRegistro("o".repeat(40), T0, S), SECRETO, T0, S)).toBe(false);
  });

  it("cuenta los segundos que faltan para el cambio", () => {
    expect(segundosRestantes(T0, S)).toBe(60);
    expect(segundosRestantes(T0 + 45_000, S)).toBe(15);
  });
});

describe("restricción por red (ACC-04)", () => {
  it("valida la notación CIDR", () => {
    expect(esCidrValido("10.20.0.0/16")).toBe(true);
    expect(esCidrValido("10.20.0.0")).toBe(false);
    expect(esCidrValido("300.1.1.1/8")).toBe(false);
    expect(esCidrValido("10.0.0.0/33")).toBe(false);
  });

  it("comprueba si una IP pertenece a la red", () => {
    expect(ipEnRed("10.20.5.7", "10.20.0.0/16")).toBe(true);
    expect(ipEnRed("10.21.5.7", "10.20.0.0/16")).toBe(false);
    expect(ipEnRed("::ffff:192.168.1.40", "192.168.1.0/24")).toBe(true);
    expect(ipEnRed("local", "192.168.1.0/24")).toBe(false);
  });

  it("sin redes configuradas no restringe", () => {
    expect(ipPermitida("8.8.8.8", [])).toBe(true);
    expect(ipPermitida("8.8.8.8", ["10.20.0.0/16"])).toBe(false);
  });
});

describe("nombre inicial del estudiante", () => {
  it.each([
    ["juan.perez@unah.hn", "Juan Perez"],
    ["Maria_Lopez2@UNAH.HN", "Maria Lopez2"],
    ["20221000123@unah.hn", "Estudiante"],
  ])("%s → %s", (correo, nombre) => {
    expect(nombreDesdeCorreo(correo)).toBe(nombre);
  });
});