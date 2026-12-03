import { describe, expect, it } from "vitest";
import { correoDocenteSchema, esCorreoDocente, normalizarCorreo } from "@/lib/correo";

describe("correo institucional docente", () => {
  it.each(["nombre@unah.edu.hn", "Nombre.Apellido@UNAH.EDU.HN", "  docente@unah.edu.hn  "])("acepta %s", (c) => {
    expect(esCorreoDocente(c)).toBe(true);
  });

  it.each(["alumno@unah.hn", "persona@gmail.com", "x@sub.unah.edu.hn", "x@unah.edu.hn.evil.com", "@unah.edu.hn", "sin-arroba.unah.edu.hn"])(
    "rechaza %s",
    (c) => {
      expect(esCorreoDocente(c)).toBe(false);
    },
  );

  it("normaliza a minúsculas y sin espacios", () => {
    expect(normalizarCorreo("  Docente@UNAH.edu.HN ")).toBe("docente@unah.edu.hn");
    expect(correoDocenteSchema.parse(" Docente@UNAH.edu.hn")).toBe("docente@unah.edu.hn");
  });
});
