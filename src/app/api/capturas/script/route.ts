import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Entrega scripts/capturar-hardware.ps1 para ejecutarlo sin copiarlo ni cambiar de carpeta:
 *   powershell -Command "& ([scriptblock]::Create((Invoke-RestMethod <servidor>/api/capturas/script))) -Servidor … -Token …"
 * El script es público (está en el repositorio) y no contiene secretos: la autorización es el
 * token temporal que solo genera un administrador desde la ficha técnica.
 */
export async function GET() {
  const texto = await readFile(path.join(process.cwd(), "scripts", "capturar-hardware.ps1"), "utf8");
  return new Response(texto.replace(/^﻿/, ""), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": 'inline; filename="capturar-hardware.ps1"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
