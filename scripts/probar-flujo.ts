/**
 * Pruebas funcionales de LabControl (requiere el servidor en http://localhost:3000).
 *  - Validación del dominio institucional docente.
 *  - Normalización de correos.
 *  - Endpoint de capturas: autorización, formato y tamaño.
 *  - Protección de rutas sin sesión.
 *  - Respuesta neutra del flujo OTP (no revela qué correos existen).
 *  - ACC-12: dominio estudiantil, QR rotativo de /registro y rutas nuevas protegidas.
 *
 * Uso: npm run test:flujo
 */
import "dotenv/config";
import { createHmac } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { esCorreoDocente, esCorreoEstudiante, normalizarCorreo } from "../src/lib/correo";
import { tokenRegistro } from "../src/lib/qr";
import { capturaSchema } from "../src/lib/hardware";
import { exigirBaseDePruebas } from "./solo-pruebas";

// El servidor bajo prueba debe iniciarse con la misma DATABASE_URL de PRUEBAS.
exigirBaseDePruebas(["DATABASE_URL"]);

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
    // ACC-02/ACC-12: el dominio estudiantil es distinto del docente
  registrar('Dominio estudiantil: "alumno@unah.hn" aceptado', esCorreoEstudiante("alumno@unah.hn"));
  registrar('Dominio estudiantil: "docente@unah.edu.hn" rechazado', !esCorreoEstudiante("docente@unah.edu.hn"));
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
    for (const ruta of ["/", "/inventario", "/laboratorio", "/administracion", "/inventario/EST-21", "/qr/pantalla", "/historial", "/reportes/uso", "/historial/exportar", "/reportes/uso/exportar"]) {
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

    // ACC-12: un QR vigente (ventana actual o anterior) sí muestra el formulario; uno viejo no.
  // El secreto se calcula igual que secretoQr() en src/lib/env.ts (ese archivo es "server-only").
  const secreto = process.env.QR_SECRETO || createHmac("sha256", process.env.OTP_HMAC_SECRET ?? "").update("labcontrol:qr").digest("base64url");
  const ventana = Number(process.env.QR_VENTANA_SEGUNDOS || 60);
  const casosQr: [string, number, boolean][] = [
    ["vigente", 0, true],
    ["de la ventana anterior", ventana, true],
    ["de hace dos ventanas", 2 * ventana, false],
  ];
  for (const [nombre, atrasS, aceptado] of casosQr) {
    const q = tokenRegistro(secreto, Date.now() - atrasS * 1000, ventana);
    r = await fetch(`${BASE}/registro?q=${q}`, { redirect: "manual" });
    const html = r.status === 200 ? await r.text() : "";
    registrar(`/registro con QR ${nombre} → ${aceptado ? "muestra el formulario" : "pide escanear"}`, r.status === 200 && html.includes("Enviar código") === aceptado, `HTTP ${r.status}`);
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
