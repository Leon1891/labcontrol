import { NextResponse, type NextRequest } from "next/server";
import { esPersonal, obtenerUsuario } from "@/lib/auth/sesion";
import { fechaHonduras, generarCsv, leerRango } from "@/lib/rango";
import { agregarUso, diasEntre } from "@/lib/reportes-uso";
import { usosParaReporte } from "@/lib/uso";

const TIPOS = { estacion: "porEstacion", dia: "porDia", franja: "porFranja", rol: "porRol" } as const;

/** ACC-09: exporta a CSV el reporte de uso (por estación, día, franja horaria o rol). */
export async function GET(req: NextRequest) {
  const u = await obtenerUsuario();
  if (!u) return NextResponse.json({ error: "Sesión no válida." }, { status: 401 });
  if (!esPersonal(u)) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const sp = req.nextUrl.searchParams;
  const tipo = (sp.get("tipo") ?? "estacion") as keyof typeof TIPOS;
  if (!(tipo in TIPOS)) return NextResponse.json({ error: "Tipo de reporte inválido." }, { status: 400 });
  const { desde, hasta } = leerRango(sp.get("desde"), sp.get("hasta"), fechaHonduras(new Date()), 30);
  const datos = await usosParaReporte(u, desde, hasta);
  const r = agregarUso(datos.registros, datos.rango, datos.estaciones, diasEntre(desde, hasta));
  const csv = generarCsv([tipo, "minutos", "horas", "usos"], r[TIPOS[tipo]].map((f) => [f.clave, f.minutos, (f.minutos / 60).toFixed(2), f.usos]));
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reporte-uso-${tipo}-${desde}-a-${hasta}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}