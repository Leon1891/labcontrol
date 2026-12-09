import type { Metadata } from "next";
import QRCode from "qrcode";
import { LogoCarrera, LogoUnah } from "@/components/marca";
import { requerirPersonal } from "@/lib/auth/sesion";
import { env, secretoQr } from "@/lib/env";
import { qrVigente } from "@/lib/qr";
import { Renovador } from "./renovador";

export const metadata: Metadata = { title: "QR para estudiantes" };

/**
 * ACC-04: pantalla para proyectar dentro del laboratorio. El QR cambia cada
 * QR_VENTANA_SEGUNDOS; una foto enviada fuera deja de servir en poco tiempo.
 * Solo el personal puede abrirla (requiere sesión).
 */
export default async function PantallaQr() {
  await requerirPersonal();
  const { token, restantes } = qrVigente(secretoQr(), env().QR_VENTANA_SEGUNDOS);
  const destino = new URL("/registro", env().APP_URL);
  destino.searchParams.set("q", token);
  const qr = await QRCode.toString(destino.toString(), { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#142B49", light: "#FFFFFF" } });
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-white p-8 text-center">
      <div className="flex items-center gap-3"><LogoUnah alto={48} /><LogoCarrera tam={56} /></div>
      <div>
        <h1 className="text-3xl font-semibold text-institucional">Registra tu uso del laboratorio</h1>
        <p className="mt-1 text-base text-tenue">Escanea con tu teléfono e ingresa con tu correo estudiantil</p>
      </div>
      <div className="w-[min(70vw,420px)] rounded-3xl border border-borde p-4" dangerouslySetInnerHTML={{ __html: qr }} />
      <Renovador restantes={restantes} />
      {process.env.NODE_ENV !== "production" && (
        // Solo en desarrollo: permite probar el registro en el mismo equipo, sin teléfono.
        <a href={destino.toString()} className="text-xs text-institucional underline">Abrir el registro en este equipo (solo desarrollo)</a>
      )}
      <div className="h-0.5 w-12 rounded-full bg-dorado" />
    </main>
  );
}