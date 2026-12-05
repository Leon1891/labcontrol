import { NextResponse, type NextRequest } from "next/server";
import { esPersonal, obtenerUsuario } from "@/lib/auth/sesion";
import { fechaHora } from "@/lib/formato";
import { generarCsv, minutosEntre } from "@/lib/rango";
import { consultarUsos, leerFiltroUso } from "@/lib/uso";
import { ETIQUETA_CIERRE, ETIQUETA_ROL } from "../uso";

/** ACC-08: exporta a CSV el historial de utilización con los mismos filtros de la pantalla. */
export async function GET(req: NextRequest) {
  const u = await obtenerUsuario();
  if (!u) return NextResponse.json({ error: "Sesión no válida." }, { status: 401 });
  if (!esPersonal(u)) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const f = leerFiltroUso(Object.fromEntries(req.nextUrl.searchParams));
  const { filas } = await consultarUsos(u, f, null);
  const csv = generarCsv(
    ["estacion", "posicion", "persona", "rol", "docente_responsable", "inicio", "fin", "duracion_min", "cierre", "motivo_cierre", "observaciones"],
    filas.map((x) => [
      x.estacion,
      x.posicion ?? "",
      x.persona,
      x.rol ? ETIQUETA_ROL[x.rol] : "",
      x.responsable ?? "",
      fechaHora(x.inicioEn),
      x.finEn ? fechaHora(x.finEn) : "En uso",
      x.finEn ? minutosEntre(x.inicioEn, x.finEn) : "",
      x.cerradaPor ? ETIQUETA_CIERRE[x.cerradaPor] : "",
      x.motivoCierre ?? "",
      x.observaciones ?? "",
    ]),
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="historial-uso-${f.desde}-a-${f.hasta}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}