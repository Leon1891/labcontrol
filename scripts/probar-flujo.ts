/**
 * Pruebas funcionales de LabControl (requiere el servidor en http://localhost:3000).
 *  - Validación del dominio institucional docente.
 *  - Normalización de correos.
 *  - Endpoint de capturas: autorización, formato y tamaño.
 *  - Protección de rutas sin sesión.
 *  - Respuesta neutra del flujo OTP (no revela qué correos existen).
 *
 * Uso: npm run test:flujo
 */
import "dotenv/config";
import { readFileSync, existsSync } from "node:fs";
import { esCorreoDocente, normalizarCorreo } from "../src/lib/correo";
import { capturaSchema } from "../src/lib/hardware";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const resultados: { prueba: string; ok: boolean; detalle: string }[] = [];
const registrar = (prueba: string, ok: boolean, detalle = "") => resultados.push({ prueba, ok, detalle });

async function main() {
  // 1. Dominio institucional
  const casos: [string, boolean][] = [
    ["nombre@unah.edu.hn", true],
    ["  Nombre.Apellido@UNAH.EDU.HN ", true],
    ["alumno@unah.hn", false],
    ["persona@gmail.com", false],
    ["x@sub.unah.edu.hn", false],
    ["x@unah.edu.hn.evil.com", false],
    ["sin-arroba.unah.edu.hn", false],
    ["@unah.edu.hn", false],
  ];
  for (const [correo, esperado] of casos) {
    registrar(`Dominio: "${correo.trim()}" ${esperado ? "aceptado" : "rechazado"}`, esCorreoDocente(correo) === esperado);
  }
  registrar("Normalización de correo (minúsculas y espacios)", normalizarCorreo("  Docente@UNAH.edu.HN ") === "docente@unah.edu.hn");

  // 2. Esquema de captura. Usa la captura real local si existe (capturas/ no se versiona porque
  //    contiene números de serie) y, si no, la captura sintética versionada para CI y colaboradoras.
  const archivoLocal = "capturas/ext-prueba-01.captura.json";
  const archivo = existsSync(archivoLocal) ? archivoLocal : "tests/fixtures/captura-sintetica.json";
  {
    const json = JSON.parse(readFileSync(archivo, "utf8").replace(/^﻿/, ""));
    const v = capturaSchema.safeParse(json);
    registrar(`El JSON de captura (${archivo}) cumple el esquema`, v.success, v.success ? "" : JSON.stringify(v.error.issues[0]));
  }
  registrar("El esquema rechaza un formato desconocido", !capturaSchema.safeParse({ formato: "otro" }).success);

  // 3. Endpoint de capturas
  const post = (cuerpo: string, auth?: string) =>
    fetch(`${BASE}/api/capturas`, { method: "POST", headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) }, body: cuerpo });
  let r = await post("{}");
  registrar("Captura sin autorización → 401", r.status === 401, `HTTP ${r.status}`);
  r = await post("{}", "Bearer corto");
  registrar("Captura con token mal formado → 401", r.status === 401, `HTTP ${r.status}`);
  r = await post("no es json", `Bearer ${"A".repeat(43)}`);
  registrar("Captura con JSON inválido → 400", r.status === 400, `HTTP ${r.status}`);
  r = await post(JSON.stringify({ formato: "otro" }), `Bearer ${"A".repeat(43)}`);
  registrar("Captura con formato incorrecto → 422", r.status === 422, `HTTP ${r.status}`);
  r = await post(readFileSync(archivo, "utf8"), `Bearer ${"A".repeat(43)}`);
  registrar("Captura válida con token inexistente → 401", r.status === 401, `HTTP ${r.status}`);
  r = await post("x".repeat(70 * 1024), `Bearer ${"A".repeat(43)}`);
  registrar("Captura que excede 64 KB → 413", r.status === 413, `HTTP ${r.status}`);

  // 4. Rutas protegidas sin sesión
    for (const ruta of ["/", "/inventario", "/laboratorio", "/administracion", "/inventario/EST-21", "/qr/pantalla", "/historial"]) {
    r = await fetch(`${BASE}${ruta}`, { redirect: "manual" });
    const destino = r.headers.get("location") ?? "";
    registrar(`Sin sesión, ${ruta} redirige a /acceso`, r.status >= 300 && r.status < 400 && destino.includes("/acceso"), `HTTP ${r.status} → ${destino}`);
  }

  // 5. Renovación con cookie inválida no concede acceso
  r = await fetch(`${BASE}/api/auth/renovar?siguiente=/`, { redirect: "manual", headers: { cookie: "lc_sesion=token.falso.invalido" } });
  registrar("Renovación con sesión inválida redirige a /acceso", (r.headers.get("location") ?? "").includes("/acceso"), `HTTP ${r.status}`);
  r = await fetch(`${BASE}/api/auth/renovar?siguiente=//sitio-externo.example`, { redirect: "manual" });
  registrar("Renovación no permite redirecciones abiertas", !(r.headers.get("location") ?? "").includes("sitio-externo"), r.headers.get("location") ?? "");

  // 6. Cabeceras de seguridad
  r = await fetch(`${BASE}/acceso`);
  registrar("Cabeceras X-Frame-Options y nosniff presentes", r.headers.get("x-frame-options") === "DENY" && r.headers.get("x-content-type-options") === "nosniff");

    const csp = r.headers.get("content-security-policy") ?? "";
  registrar("Content-Security-Policy presente (ACC-11)", csp.includes("default-src 'self'") && csp.includes("frame-ancestors 'none'"), csp.slice(0, 80));

  // ACC-03/ACC-04: /registro es pública, pero sin un QR vigente no inicia el flujo
  for (const ruta of ["/registro", "/registro?q=falso", `/registro?q=${"A".repeat(32)}`]) {
    r = await fetch(`${BASE}${ruta}`, { redirect: "manual" });
    const html = r.status === 200 ? await r.text() : "";
    registrar(`${ruta} sin QR vigente → pide escanear el QR`, r.status === 200 && html.includes("Escanea el código QR") && !html.includes("Enviar código"), `HTTP ${r.status}`);
  }

  const fallidas = resultados.filter((x) => !x.ok).length;
  for (const x of resultados) console.log(`${x.ok ? "PASA " : "FALLA"} | ${x.prueba}${x.detalle ? ` (${x.detalle})` : ""}`);
  console.log(`\nTotal: ${resultados.length} · Pasan: ${resultados.length - fallidas} · Fallan: ${fallidas}`);
  if (fallidas > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
