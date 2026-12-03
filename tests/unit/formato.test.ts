import { describe, expect, it } from "vitest";
import { capacidad, enmascarar, hora, ZONA_HORARIA } from "@/lib/formato";

describe("formato", () => {
  it("usa la zona horaria de Honduras (UTC-6, sin horario de verano)", () => {
    expect(ZONA_HORARIA).toBe("America/Tegucigalpa");
    // 18:30 UTC = 12:30 en Honduras
    expect(hora(new Date("2026-12-03T18:30:00Z"))).toMatch(/12:30/);
  });

  it("enmascara números de serie dejando 4 caracteres", () => {
    expect(enmascarar("ABCDEF123456")).toBe("••••3456");
    expect(enmascarar("123")).toBe("••••");
    expect(enmascarar(null)).toBe("No disponible");
  });

  it("expresa capacidades en GB/TB", () => {
    expect(capacidad(8 * 1024 ** 3)).toBe("8.0 GB");
    expect(capacidad(512 * 1024 ** 3)).toBe("512 GB");
    expect(capacidad(2048 * 1024 ** 3)).toBe("2.0 TB");
    expect(capacidad(null)).toBe("No disponible");
  });
});
