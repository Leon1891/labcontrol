import { describe, expect, it } from "vitest";
import { esTokenRegistroValido, tokenRegistro } from "@/lib/qr";
import { nombreDesdeCorreo } from "@/lib/correo";

const SECRETO = "s".repeat(40);

describe("token del QR de registro (ACC-03)", () => {
  it("el token generado es válido", () => {
    expect(esTokenRegistroValido(tokenRegistro(SECRETO), SECRETO)).toBe(true);
  });

  it("sin token, con un token manipulado o firmado con otro secreto → rechazado", () => {
    const t = tokenRegistro(SECRETO);
    expect(esTokenRegistroValido("", SECRETO)).toBe(false);
    expect(esTokenRegistroValido(t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"), SECRETO)).toBe(false);
    expect(esTokenRegistroValido(t + "x", SECRETO)).toBe(false);
    expect(esTokenRegistroValido(tokenRegistro("o".repeat(40)), SECRETO)).toBe(false);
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