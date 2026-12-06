import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";
import { plantillaCodigoAcceso } from "./plantilla-correo";

/**
 * Servicio modular de correo por SMTP.
 * Desarrollo: Mailpit (buzón local, http://localhost:8025) — los correos NO salen a Internet.
 * Producción: Brevo o SMTP institucional configurando MAIL_* en .env (docs/DESPLIEGUE_VPS.md §7).
 */
let transporte: Transporter | null = null;

const esLocal = (host: string) => host === "127.0.0.1" || host === "localhost" || host === "mailpit";

function obtenerTransporte() {
  if (!transporte) {
    const e = env();
    transporte = nodemailer.createTransport({
      host: e.MAIL_HOST,
      port: e.MAIL_PORT,
      secure: e.MAIL_SECURE === "true",
      // ACC-10: fuera del buzón local se exige cifrado (STARTTLS en 587) para no enviar la
      // contraseña SMTP en claro.
      requireTLS: e.MAIL_SECURE !== "true" && !esLocal(e.MAIL_HOST),
      auth: e.MAIL_USER ? { user: e.MAIL_USER, pass: e.MAIL_PASSWORD ?? "" } : undefined,
      // Un servidor SMTP lento no debe dejar colgada la pantalla de acceso.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return transporte;
}

export async function enviarCodigoAcceso(destino: string, codigo: string, minutos: number) {
  const correo = plantillaCodigoAcceso(codigo, minutos, process.env.NODE_ENV !== "production");
  try {
    await obtenerTransporte().sendMail({ from: env().MAIL_FROM, to: destino, subject: correo.asunto, text: correo.texto, html: correo.html });
  } catch (e) {
    // Solo el tipo de error: ni el destinatario, ni el código, ni las credenciales van al registro.
    const detalle = e && typeof e === "object" ? ("code" in e ? String(e.code) : "") || ("responseCode" in e ? `SMTP ${String(e.responseCode)}` : "") : "";
    console.error(`[correo] no se pudo enviar el código de acceso${detalle ? ` (${detalle})` : ""}`);
    throw new Error("CORREO_NO_ENVIADO");
  }
}