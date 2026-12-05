import { describe, expect, it } from "vitest";
import { plantillaCodigoAcceso } from "@/lib/plantilla-correo";

describe("plantilla del correo de acceso (ACC-10)", () => {
  const prod = plantillaCodigoAcceso("123456", 5, false);
  const dev = plantillaCodigoAcceso("123456", 5, true);

  it("el asunto no incluye el código", () => {
    expect(prod.asunto).toBe("Tu código de acceso a LabControl");
    expect(prod.asunto).not.toContain("123456");
  });

  it("el cuerpo incluye el código y la vigencia", () => {
    expect(prod.texto).toContain("123456");
    expect(prod.texto).toContain("5 minutos");
    expect(prod.html).toContain("123456");
    expect(prod.html).toContain('lang="es"');
  });

  it("en desarrollo se identifica como prueba", () => {
    expect(dev.asunto.startsWith("[Desarrollo] ")).toBe(true);
    expect(dev.texto).toContain("Mailpit");
    expect(prod.texto).not.toContain("Mailpit");
  });

  it("rechaza un código que no sea de 6 dígitos", () => {
    expect(() => plantillaCodigoAcceso("12345", 5, false)).toThrow();
    expect(() => plantillaCodigoAcceso("<b>1</b>", 5, false)).toThrow();
  });
});