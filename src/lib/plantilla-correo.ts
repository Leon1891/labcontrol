/**
 * Plantilla del correo con el código de acceso (ACC-10). Función pura: se prueba sin SMTP.
 * El código NO va en el asunto: el asunto se ve en las notificaciones del teléfono y en la
 * pantalla de bloqueo, y lo vería cualquiera que esté al lado.
 */
export type CorreoCodigo = { asunto: string; texto: string; html: string };

export function plantillaCodigoAcceso(codigo: string, minutos: number, desarrollo: boolean): CorreoCodigo {
  if (!/^\d{6}$/.test(codigo)) throw new Error("El código debe tener 6 dígitos.");
  const prefijo = desarrollo ? "[Desarrollo] " : "";
  const aviso = desarrollo ? "Mensaje de prueba: en desarrollo los correos se quedan en el buzón local (Mailpit) y no salen a Internet." : "";
  const texto = [
    `Tu código de acceso a LabControl es ${codigo}.`,
    "",
    `Vence en ${minutos} minutos y solo puede usarse una vez.`,
    "Si no solicitaste este código, ignora este mensaje. Nadie del laboratorio te lo pedirá por teléfono ni por chat.",
    ...(aviso ? ["", aviso] : []),
  ].join("\n");
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#FAFBFC;font-family:Segoe UI,Arial,sans-serif;color:#142B49">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="420" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #EDF2F7;border-radius:14px">
  <tr><td style="padding:28px 28px 8px"><div style="font-size:18px;font-weight:600">LabControl</div>
  <div style="font-size:12px;color:#5b6b80">Ingeniería en Sistemas — UNAH Comayagua</div></td></tr>
  <tr><td style="padding:16px 28px"><p style="margin:0 0 12px;font-size:14px">Tu código de acceso es:</p>
  <div style="font-size:30px;letter-spacing:8px;font-weight:600;background:#EDF2F7;border-radius:10px;padding:14px;text-align:center">${codigo}</div>
  <p style="margin:14px 0 0;font-size:12px;color:#5b6b80">Vence en ${minutos} minutos y solo puede usarse una vez. Si no solicitaste este código, ignora este mensaje. Nadie del laboratorio te lo pedirá por teléfono ni por chat.</p>
  ${aviso ? `<p style="margin:12px 0 0;font-size:11px;color:#8a5a00;background:#FFF7E6;border-radius:8px;padding:8px">${aviso}</p>` : ""}</td></tr>
  <tr><td style="padding:8px 28px 24px;border-top:1px solid #EDF2F7;font-size:11px;color:#8a97a8">Mensaje automático. No respondas a este correo.</td></tr>
  </table></td></tr></table></body></html>`;
  return { asunto: `${prefijo}Tu código de acceso a LabControl`, texto, html };
}