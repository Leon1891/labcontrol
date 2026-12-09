import type { NextConfig } from "next";

// Cabeceras de seguridad aplicadas a todas las respuestas.
  // ACC-11: Content-Security-Policy. Next.js necesita scripts y estilos en línea (sin nonce);
// en desarrollo, además, eval y WebSocket para la recarga en caliente.
// El QR es un <svg> en línea (no un script), compatible con esta política.
const desarrollo = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${desarrollo ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${desarrollo ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// Cabeceras de seguridad aplicadas a todas las respuestas.
const cabeceras = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// Desarrollo desde otro dispositivo de la red local (p. ej. un iPhone): el servidor de
// desarrollo bloquea por defecto los recursos pedidos desde otro host. Se habilitan solo
// los hosts listados en DEV_ORIGENES_PERMITIDOS (separados por comas, sin puerto).
const origenesDesarrollo = (process.env.DEV_ORIGENES_PERMITIDOS ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: origenesDesarrollo,
  // LabControl es una aplicación autenticada y dinámica en cada petición:
  // no se usa el prerenderizado parcial de Cache Components.
  cacheComponents: false,
  poweredByHeader: false,
  serverExternalPackages: ["pg", "@prisma/adapter-pg"],
  async headers() {
    return [{ source: "/:path*", headers: cabeceras }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
