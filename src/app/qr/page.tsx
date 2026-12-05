import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { LogoCarrera, LogoUnah } from "@/components/marca";
import { requerirAdmin } from "@/lib/auth/sesion";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "QR imprimible" };

/**
 * Hoja imprimible para el PERSONAL (solo administradores): lleva al acceso docente.
 * ACC-04: los estudiantes NO usan un QR impreso (se podría fotografiar y usar desde fuera);
 * usan el QR rotativo de /qr/pantalla, que se proyecta dentro del laboratorio.
 */
export default async function PaginaQr() {
  await requerirAdmin();
  const url = new URL("/acceso", env().APP_URL).toString();
  const qr = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#142B49", light: "#FFFFFF" } });
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 bg-white p-10 text-center">
      <div className="flex items-center gap-3"><LogoUnah alto={48} /><LogoCarrera tam={64} /></div>
      <div>
        <h1 className="text-2xl font-semibold text-institucional">LabControl</h1>
        <p className="text-sm text-tenue">Laboratorio de Ingeniería en Sistemas — UNAH Comayagua</p>
      </div>
      <div className="w-64 rounded-2xl border border-borde p-3" dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="text-sm">Personal docente: escanee para ingresar con su correo institucional docente.</p>
      <p className="font-mono text-xs text-tenue">{url}</p>
      <p className="text-xs text-sutil print:hidden">
        Para estudiantes, proyecte el <Link href="/qr/pantalla" className="font-medium text-institucional hover:underline">QR rotativo</Link>.
      </p>
      <div className="h-0.5 w-12 rounded-full bg-dorado" />
    </main>
  );
}
