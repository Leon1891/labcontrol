import { describe, expect, it } from "vitest";
import { MARCADOR_PENDIENTE, sinMarcador } from "@/lib/codigos";

describe("códigos reales frente a marcadores de pendiente", () => {
  it.each(["Pendiente", "PENDIENTE DE REGISTRAR", "Sin código", "sin codigo", "Por verificar", "N/A", "na", "---", "xxx", "???"])(
    "rechaza el marcador «%s»",
    (v) => {
      expect(MARCADOR_PENDIENTE.test(v)).toBe(true);
      expect(sinMarcador(v)).toBe(false);
    },
  );

  it.each(["G-16032", "F-42659", "CN-0ABC123", "7XK2J93", "A-12345"])("acepta el código real «%s»", (v) => {
    expect(sinMarcador(v)).toBe(true);
  });

  it("un campo vacío (null) es válido: se muestra como «Pendiente de registrar»", () => {
    expect(sinMarcador(null)).toBe(true);
  });
});
