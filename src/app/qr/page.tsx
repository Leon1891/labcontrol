import type { Metadata } from "next";
import QRCode from "qrcode";
import { LogoUnah, Monograma } from "@/components/marca";
import { requerirAdmin } from "@/lib/auth/sesion";
import { env, secretoQr } from "@/lib/env";
import { tokenRegistro } from "@/lib/qr";

export const metadata: Metadata = { title: "QR imprimible" };

/** Hoja imprimible para la entrada del laboratorio (solo administradores). */
export default async function PaginaQr() {
  await requerirAdmin();
   // ACC-03: el QR abre el registro de estudiantes. El personal ingresa en /acceso.
  const destino = new URL("/registro", env().APP_URL);
  destino.searchParams.set("q", tokenRegistro(secretoQr()));
  const url = destino.toString();
  const qr = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#142B49", light: "#FFFFFF" } });
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 bg-white p-10 text-center">
      <div className="flex items-center gap-3"><LogoUnah alto={48} /><Monograma tam={44} /></div>
      <div>
        <h1 className="text-2xl font-semibold text-institucional">LabControl</h1>
        <p className="text-sm text-tenue">Laboratorio de Ingeniería en Sistemas — UNAH Comayagua</p>
      </div>
      <div className="w-64 rounded-2xl border border-borde p-3" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="text-sm">Estudiantes: escaneen con su teléfono para registrar su uso con su correo institucional estudiantil.</p>
      <p className="text-xs text-tenue">Personal docente: {new URL("/acceso", env().APP_URL).toString()}</p>
      <div className="h-0.5 w-12 rounded-full bg-dorado" />
    </main>
  );
}
