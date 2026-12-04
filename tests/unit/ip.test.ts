import { describe, expect, it } from "vitest";
import { ipDesdeCabeceras } from "@/lib/ip";

const cabeceras = (valores: Record<string, string>) => ({ get: (n: string) => valores[n.toLowerCase()] ?? null });

describe("IP del cliente (ACC-11)", () => {
  it("sin proxy de confianza ignora las cabeceras: falsificarlas no cambia la clave del límite", () => {
    expect(ipDesdeCabeceras(cabeceras({ "x-forwarded-for": "1.2.3.4" }), false)).toBe("directa");
    expect(ipDesdeCabeceras(cabeceras({ "x-forwarded-for": "5.6.7.8" }), false)).toBe("directa");
    expect(ipDesdeCabeceras(cabeceras({ "x-real-ip": "9.9.9.9" }), false)).toBe("directa");
  });

  it("detrás de Nginx usa el último valor de X-Forwarded-For (el que agregó el proxy)", () => {
    expect(ipDesdeCabeceras(cabeceras({ "x-forwarded-for": "10.20.1.5" }), true)).toBe("10.20.1.5");
    expect(ipDesdeCabeceras(cabeceras({ "x-forwarded-for": "1.1.1.1, 10.20.1.5" }), true)).toBe("10.20.1.5");
  });

  it("nunca confía en X-Real-IP (Nginx no la sobrescribe)", () => {
    expect(ipDesdeCabeceras(cabeceras({ "x-real-ip": "9.9.9.9" }), true)).toBe("desconocida");
  });
});