import { NextResponse } from "next/server";
import { conContexto } from "@/lib/db";

/**
 * Comprobación de salud para el lanzador local y el monitoreo del VPS.
 * No revela datos: solo indica si el servidor y la base de datos responden.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await conContexto({ sistema: true }, (tx) => tx.$queryRaw`SELECT 1`);
    return NextResponse.json({ servicio: "labcontrol", estado: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ servicio: "labcontrol", estado: "sin_base_de_datos" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
