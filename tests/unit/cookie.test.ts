import { afterEach, describe, expect, it, vi } from "vitest";
import { cookieSegura, opcionesCookie } from "@/lib/auth/jwt";

afterEach(() => vi.unstubAllEnvs());

describe("marca Secure de las cookies de sesión", () => {
  it("se activa por defecto en producción", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COOKIE_SEGURA", "");
    expect(cookieSegura()).toBe(true);
  });

  it("COOKIE_SEGURA=false la desactiva para el modo local por HTTP en la red del laboratorio", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COOKIE_SEGURA", "false");
    expect(opcionesCookie(60).secure).toBe(false);
  });

  it("COOKIE_SEGURA=true la fuerza aunque no sea producción", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("COOKIE_SEGURA", "true");
    expect(cookieSegura()).toBe(true);
  });

  it("las demás opciones no cambian", () => {
    const o = opcionesCookie(120);
    expect(o).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 120 });
  });
});
