import { describe, expect, it } from "vitest";
import {
  correoDocenteSchema,
  correoInstitucionalSchema,
  esCorreoDeDominios,
  esCorreoDocente,
  esCorreoEstudiante,
  mensajeDominioDocente,
  normalizarCorreo,
  parsearDominios,
  PATRON_DOMINIO,
} from "@/lib/correo";

describe("correo institucional docente", () => {
  it.each(["nombre@unah.edu.hn", "Nombre.Apellido@UNAH.EDU.HN", "  docente@unah.edu.hn  "])("acepta %s", (c) => {
    expect(esCorreoDocente(c)).toBe(true);
  });

  it.each(["alumno@unah.hn", "persona@gmail.com", "x@sub.unah.edu.hn", "x@unah.edu.hn.evil.com", "@unah.edu.hn", "sin-arroba.unah.edu.hn", "a@b@unah.edu.hn"])(
    "rechaza %s",
    (c) => {
      expect(esCorreoDocente(c)).toBe(false);
    },
  );

  it("normaliza a minúsculas y sin espacios", () => {
    expect(normalizarCorreo("  Docente@UNAH.edu.HN ")).toBe("docente@unah.edu.hn");
    expect(correoDocenteSchema.parse(" Docente@UNAH.edu.HN")).toBe("docente@unah.edu.hn");
  });
});

describe("correo institucional estudiantil", () => {
  it.each(["alumno@unah.hn", " Alumno.Apellido@UNAH.HN "])("acepta %s", (c) => {
    expect(esCorreoEstudiante(c)).toBe(true);
  });

  it.each(["docente@unah.edu.hn", "x@sub.unah.hn", "x@unah.hn.evil.com", "x@evilunah.hn"])("rechaza %s", (c) => {
    expect(esCorreoEstudiante(c)).toBe(false);
  });
});

describe("dominios configurables (ACC-02)", () => {
  it("lee una lista separada por comas, quita @, espacios y repetidos", () => {
    expect(parsearDominios(" unah.edu.hn, @Otro.HN ,unah.edu.hn,, ")).toEqual(["unah.edu.hn", "otro.hn"]);
  });

  it("acepta cualquiera de varios dominios configurados, sin subdominios", () => {
    const dominios = ["unah.edu.hn", "otro.hn"];
    expect(esCorreoDeDominios("a@otro.hn", dominios)).toBe(true);
    expect(esCorreoDeDominios("a@unah.edu.hn", dominios)).toBe(true);
    expect(esCorreoDeDominios("a@sub.otro.hn", dominios)).toBe(false);
    expect(esCorreoDeDominios("a@otro.hn.evil.com", dominios)).toBe(false);
  });

  it("cambiar el dominio no requiere cambiar código", () => {
    const schema = correoInstitucionalSchema(["nuevo.edu.hn"], mensajeDominioDocente(["nuevo.edu.hn"]));
    expect(schema.parse("Docente@Nuevo.edu.hn")).toBe("docente@nuevo.edu.hn");
    const r = schema.safeParse("docente@unah.edu.hn");
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Ingresa un correo institucional docente válido (@nuevo.edu.hn).");
  });

  it.each(["unah.edu.hn", "unah.hn", "mi-dominio.org"])("dominio válido: %s", (d) => {
    expect(PATRON_DOMINIO.test(d)).toBe(true);
  });

  it.each(["", "unah", "-unah.hn", "unah..hn", "unah.hn/", "un ah.hn", "*.unah.hn"])("dominio inválido: '%s'", (d) => {
    expect(PATRON_DOMINIO.test(d)).toBe(false);
  });
});