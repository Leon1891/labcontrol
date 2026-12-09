/**
 * Genera capturas de pantalla REALES del sistema en ejecución para la entrega académica.
 * - Abre Microsoft Edge sin interfaz mediante el protocolo DevTools (sin dependencias extra).
 * - Crea una sesión del primer administrador activo de la base de PRUEBAS (misma tabla
 *   sesiones_auth que el flujo OTP) y la revoca al terminar. Nunca se ejecuta sobre la base real.
 * - Opcionalmente convierte salidas de consola (.txt) reales en imágenes.
 *
 * Uso: npx tsx scripts/generar-evidencias.ts <carpetaSalida> [archivo.txt=Título ...]
 */
import "dotenv/config";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";
import { DURACION_ACCESO_S, firmarToken } from "../src/lib/auth/jwt";
import { exigirBaseDePruebas } from "./solo-pruebas";

// Las capturas se toman sobre una base de PRUEBAS (por ejemplo, la restauración del respaldo).
exigirBaseDePruebas(["DATABASE_URL"]);

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = process.env.APP_URL ?? "http://localhost:3000";
const PUERTO = 9333;
const salida = path.resolve(process.argv[2] ?? "evidencias");
mkdirSync(salida, { recursive: true });

type Pantalla = { archivo: string; ruta: string; movil?: boolean; sinSesion?: boolean; antes?: string };
// Conjunto «real»: copia restaurada de la base final (inventario real, sin datos inventados).
// Conjunto «pruebas»: base de pruebas aislada con datos SINTÉTICOS para mostrar uso e incidencias.
const CONJUNTO = process.env.EVIDENCIAS_CONJUNTO === "pruebas" ? "pruebas" : "real";
const PANTALLAS_REALES: Pantalla[] = [
  { archivo: "01_acceso_institucional.png", ruta: "/acceso", sinSesion: true },
  { archivo: "01b_acceso_movil.png", ruta: "/acceso", sinSesion: true, movil: true },
  { archivo: "02_panel_principal.png", ruta: "/" },
  { archivo: "03_mapa_laboratorio.png", ruta: "/laboratorio" },
  { archivo: "03b_mapa_movil.png", ruta: "/laboratorio", movil: true },
  { archivo: "04_editar_distribucion.png", ruta: "/laboratorio?editar=1" },
  { archivo: "05_inventario.png", ruta: "/inventario" },
  { archivo: "06_inventario_pendiente.png", ruta: "/inventario/pendientes" },
  { archivo: "06b_inventario_pendiente_movil.png", ruta: "/inventario/pendientes", movil: true },
  { archivo: "07_monitores_integrados.png", ruta: "/inventario/componentes?q=G-160" },
  { archivo: "08_ficha_caja_21.png", ruta: "/inventario/CAJA-21" },
  { archivo: "09_ficha_caja_33_con_pendientes.png", ruta: "/inventario/CAJA-33" },
  { archivo: "10_equipos_de_practicas.png", ruta: "/inventario?categoria=PRACTICAS" },
  { archivo: "11_mobiliario_sillas.png", ruta: "/inventario/mobiliario" },
  { archivo: "12_incidencias.png", ruta: "/incidencias" },
  { archivo: "13_historial.png", ruta: "/historial?ver=uso" },
  { archivo: "14_reportes_de_uso.png", ruta: "/reportes/uso" },
  { archivo: "15_administracion.png", ruta: "/administracion" },
  { archivo: "16_qr_estudiantes.png", ruta: "/qr/pantalla" },
];
const PANTALLAS_PRUEBAS: Pantalla[] = [
  { archivo: "P01_mapa_con_uso_sintetico.png", ruta: "/laboratorio" },
  { archivo: "P02_panel_con_uso_sintetico.png", ruta: "/" },
  { archivo: "P03_historial_sintetico.png", ruta: "/historial?ver=uso" },
  { archivo: "P04_incidencias_sinteticas.png", ruta: "/incidencias" },
  { archivo: "P05_reportes_sinteticos.png", ruta: "/reportes/uso" },
  { archivo: "P06_ficha_equipo_sintetico.png", ruta: "/inventario/EST-40" },
];
const PANTALLAS = CONJUNTO === "pruebas" ? PANTALLAS_PRUEBAS : PANTALLAS_REALES;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

class Cdp {
  private id = 0;
  private pendientes = new Map<number, (v: { result?: unknown; error?: unknown }) => void>();
  private eventos: ((m: { method: string }) => void)[] = [];
  constructor(private ws: WebSocket) {
    ws.onmessage = (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id && this.pendientes.has(m.id)) {
        this.pendientes.get(m.id)!(m);
        this.pendientes.delete(m.id);
      } else if (m.method) this.eventos.forEach((f) => f(m));
    };
  }
  enviar<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((ok, mal) =>
      this.pendientes.set(id, (m) => (m.error ? mal(new Error(`${method}: ${JSON.stringify(m.error)}`)) : ok(m.result as T))),
    );
  }
  esperarEvento(metodo: string, maxMs = 15000) {
    return new Promise<void>((ok) => {
      const t = setTimeout(ok, maxMs);
      this.eventos.push((m) => {
        if (m.method === metodo) {
          clearTimeout(t);
          ok();
        }
      });
    });
  }
}

async function crearSesionDemo() {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query("BEGIN");
  await db.query("SELECT set_config('lc.contexto','sistema',true)");
  const u = await db.query<{ id: string }>("SELECT id FROM usuarios WHERE rol = 'ADMINISTRADOR' AND activo ORDER BY creado_en LIMIT 1");
  if (!u.rows[0]) throw new Error("La base de pruebas no tiene un administrador activo (npm run admin:registrar).");
  const s = await db.query<{ id: string }>(
    "INSERT INTO sesiones_auth (id, usuario_id, expira_en, user_agent) VALUES (gen_random_uuid(), $1, now() + interval '20 minutes', 'generador-evidencias') RETURNING id",
    [u.rows[0].id],
  );
  await db.query("INSERT INTO auditoria (usuario_id, accion, entidad, entidad_id) VALUES ($1, 'SESION_EVIDENCIAS', 'sesion', $2)", [u.rows[0].id, s.rows[0].id]);
  await db.query("COMMIT");
  await db.end();
  return { sub: u.rows[0].id, sid: s.rows[0].id };
}

async function revocarSesion(sid: string) {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query("BEGIN");
  await db.query("SELECT set_config('lc.contexto','sistema',true)");
  await db.query("UPDATE sesiones_auth SET revocada_en = now() WHERE id = $1", [sid]);
  await db.query("COMMIT");
  await db.end();
}

function htmlDeTexto(titulo: string, contenido: string, nota: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html><html lang="es"><meta charset="utf-8"><style>
  body{margin:0;background:#EDF2F7;font-family:Segoe UI,sans-serif;padding:28px}
  .v{max-width:1180px;margin:auto;border-radius:12px;overflow:hidden;box-shadow:0 8px 30px rgb(20 43 73/.15)}
  .b{background:#142B49;color:#fff;padding:10px 16px;font-size:13px;display:flex;justify-content:space-between}
  pre{margin:0;background:#0F1B2D;color:#E6EDF5;padding:18px 20px;font:13px/1.55 Cascadia Mono,Consolas,monospace;white-space:pre-wrap}
  .n{font-size:12px;color:#5b6b80;max-width:1180px;margin:10px auto 0}</style>
  <div class="v"><div class="b"><span>${esc(titulo)}</span><span>LabControl</span></div><pre>${esc(contenido)}</pre></div>
  <p class="n">${esc(nota)}</p></html>`;
}

async function main() {
  const perfil = mkdtempSync(path.join(tmpdir(), "lc-edge-"));
  const edge = spawn(EDGE, [
    "--headless=new",
    `--remote-debugging-port=${PUERTO}`,
    `--user-data-dir=${perfil}`,
    "--hide-scrollbars",
    "--no-first-run",
    "--disable-extensions",
    "about:blank",
  ]);
  let sid: string | null = null;
  try {
    let objetivo: { webSocketDebuggerUrl: string } | null = null;
    for (let i = 0; i < 40 && !objetivo; i++) {
      await esperar(250);
      try {
        const lista = (await (await fetch(`http://127.0.0.1:${PUERTO}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
        objetivo = lista.find((t) => t.type === "page") ?? null;
      } catch {
        /* Edge aún iniciando */
      }
    }
    if (!objetivo) throw new Error("No se pudo conectar con Edge");
    const ws = new WebSocket(objetivo.webSocketDebuggerUrl);
    await new Promise((ok) => (ws.onopen = ok));
    const cdp = new Cdp(ws);
    await cdp.enviar("Page.enable");
    await cdp.enviar("Network.enable");

    const capturar = async (url: string, archivo: string, movil = false) => {
      await cdp.enviar("Emulation.setDeviceMetricsOverride", movil
        ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
        : { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
      const carga = cdp.esperarEvento("Page.loadEventFired");
      await cdp.enviar("Page.navigate", { url });
      await carga;
      await esperar(1200);
      const m = await cdp.enviar<{ cssContentSize: { width: number; height: number } }>("Page.getLayoutMetrics");
      const alto = Math.min(Math.ceil(m.cssContentSize.height), 4000);
      const ancho = movil ? 390 : 1366;
      const img = await cdp.enviar<{ data: string }>("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: ancho, height: alto, scale: 1 },
      });
      writeFileSync(path.join(salida, archivo), Buffer.from(img.data, "base64"));
      console.log(`✓ ${archivo}`);
    };

    // Pantallas sin sesión
    for (const p of PANTALLAS.filter((x) => x.sinSesion)) await capturar(BASE + p.ruta, p.archivo, p.movil);

    // Sesión del primer administrador activo de la base de PRUEBAS (se revoca al terminar)
    const s = await crearSesionDemo();
    sid = s.sid;
    const acceso = await firmarToken({ ...s, typ: "acceso" }, DURACION_ACCESO_S);
    const host = new URL(BASE).hostname;
    await cdp.enviar("Network.setCookie", { name: "lc_acceso", value: acceso, domain: host, path: "/", httpOnly: true, sameSite: "Lax" });
    for (const p of PANTALLAS.filter((x) => !x.sinSesion)) await capturar(BASE + p.ruta, p.archivo, p.movil);

    // Salidas de consola reales convertidas en imagen
    for (const arg of process.argv.slice(3)) {
      const [archivoTxt, titulo] = arg.split("=");
      const texto = readFileSync(archivoTxt, "utf8").replace(/^\uFEFF/, "");
      const html = path.join(perfil, "salida.html");
      writeFileSync(html, htmlDeTexto(titulo ?? path.basename(archivoTxt), texto, `Salida real de consola registrada en ${path.basename(archivoTxt)} y convertida a imagen para el informe.`));
      await capturar(pathToFileURL(html).toString(), path.basename(archivoTxt).replace(/\.txt$/, ".png"));
    }
    ws.close();
  } finally {
    if (sid) await revocarSesion(sid).catch(() => undefined);
    edge.kill();
    await esperar(500);
    try {
      rmSync(perfil, { recursive: true, force: true });
    } catch {
      /* perfil temporal en uso */
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
