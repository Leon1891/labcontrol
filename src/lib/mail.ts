import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";

/**
 * Servicio modular de correo por SMTP.
 * Desarrollo: Mailpit (buzón local, http://localhost:8025) — los correos NO salen a Internet.
 * Producción: Brevo o SMTP institucional configurando MAIL_* en .env.
 */
let transporte: Transporter | null = null;

function obtenerTransporte() {
  if (!transporte) {
    const e = env();
    transporte = nodemailer.createTransport({
      host: e.MAIL_HOST,
      port: e.MAIL_PORT,
      secure: e.MAIL_SECURE === "true",
      auth: e.MAIL_USER ? { user: e.MAIL_USER, pass: e.MAIL_PASSWORD ?? "" } : undefined,
    });
  }
  return transporte;
}

export async function enviarCodigoAcceso(destino: string, codigo: string, minutos: number) {
  const texto = `Tu código de acceso a LabControl es ${codigo}.\n\nVence en ${minutos} minutos y solo puede usarse una vez.\nSi no solicitaste este código, ignora este mensaje.`;
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#FAFBFC;font-family:Segoe UI,Arial,sans-serif;color:#142B49">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="420" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #EDF2F7;border-radius:14px">
  <tr><td style="padding:28px 28px 8px"><div style="font-size:18px;font-weight:600">LabControl</div>
  <div style="font-size:12px;color:#5b6b80">Ingeniería en Sistemas — UNAH Comayagua</div></td></tr>
  <tr><td style="padding:16px 28px"><p style="margin:0 0 12px;font-size:14px">Tu código de acceso es:</p>
  <div style="font-size:30px;letter-spacing:8px;font-weight:600;background:#EDF2F7;border-radius:10px;padding:14px;text-align:center">${codigo}</div>
  <p style="margin:14px 0 0;font-size:12px;color:#5b6b80">Vence en ${minutos} minutos y solo puede usarse una vez. Si no solicitaste este código, ignora este mensaje.</p></td></tr>
  <tr><td style="padding:8px 28px 24px;border-top:1px solid #EDF2F7;font-size:11px;color:#8a97a8">Mensaje automático. No respondas a este correo.</td></tr>
  </table></td></tr></table></body></html>`;
  await obtenerTransporte().sendMail({
    from: env().MAIL_FROM,
    to: destino,
    subject: `Código de acceso LabControl: ${codigo}`,
    text: texto,
    html,
  });
}
