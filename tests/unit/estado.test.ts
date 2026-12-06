import { describe, expect, it } from "vitest";
import { estadoVisual } from "@/lib/estado";

describe("estado visual de una estación", () => {
  it("operativa y libre → disponible", () => expect(estadoVisual("OPERATIVA", false, 0)).toBe("disponible"));
  it("operativa con sesión abierta → ocupada", () => expect(estadoVisual("OPERATIVA", true, 0)).toBe("ocupada"));
  it("una incidencia abierta tiene prioridad sobre la ocupación", () => expect(estadoVisual("OPERATIVA", true, 1)).toBe("falla"));
  it("estado administrativo FALLA → falla", () => expect(estadoVisual("FALLA", false, 0)).toBe("falla"));
    it("mantenimiento tiene prioridad sobre la falla y la ocupación", () => {
    expect(estadoVisual("MANTENIMIENTO", true, 2)).toBe("mantenimiento");
  });
  it("BAJA se muestra como fuera de servicio, diferenciada del mantenimiento (ACC-07)", () => {
    expect(estadoVisual("BAJA", false, 0)).toBe("fuera_servicio");
    expect(estadoVisual("BAJA", true, 3)).toBe("fuera_servicio");
  });
});
