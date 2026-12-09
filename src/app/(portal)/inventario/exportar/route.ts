import { NextResponse, type NextRequest } from "next/server";
import { esPersonal, obtenerUsuario } from "@/lib/auth/sesion";
import { inventarioParaExportar, type FiltroInventario } from "@/lib/consultas";
import { ESTADO_ADMIN, TIPO_COMPONENTE } from "@/lib/estado";
import { generarCsv } from "@/lib/rango";

const ESTADOS = ["OPERATIVA", "FALLA", "MANTENIMIENTO", "BAJA"] as const;

/** Exporta a CSV el inventario (un renglón por componente) con los mismos filtros de la pantalla. */
export async function GET(req: NextRequest) {
  const u = await obtenerUsuario();
  if (!u) return NextResponse.json({ error: "Sesión no válida." }, { status: 401 });
  if (!esPersonal(u)) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const sp = req.nextUrl.searchParams;
  const estado = ESTADOS.find((e) => e === sp.get("estado"));
  const categoria = sp.get("categoria") === "LABORATORIO" || sp.get("categoria") === "PRACTICAS" ? (sp.get("categoria") as "LABORATORIO" | "PRACTICAS") : undefined;
  const f: FiltroInventario = {
    q: sp.get("q")?.slice(0, 60) ?? undefined,
    estado: estado ?? "TODOS",
    categoria: categoria ?? "TODAS",
    pendientes: sp.get("pendientes") === "1",
    sinUbicacion: sp.get("sinUbicacion") === "1",
  };
  const equipos = await inventarioParaExportar(u, f);
  const filas: string[][] = [];
  for (const e of equipos) {
    const pos = e.ubicaciones[0]?.posicion;
    const base = [
      e.codigo,
      e.numeroCaja ? String(e.numeroCaja) : "",
      e.categoria === "PRACTICAS" ? "Prácticas" : "Laboratorio",
      e.codigoPatrimonial ?? "",
      ESTADO_ADMIN[e.estado] ?? e.estado,
      e.esExterna ? "Fuera del laboratorio" : pos ? `${pos.codigo} · ${pos.area.nombre}` : "Sin ubicación",
    ];
    if (e.asignaciones.length === 0) filas.push([...base, "", "", "", "", "", "", "", "", e.notas ?? ""]);
    for (const { componente: c } of e.asignaciones) {
      filas.push([
        ...base,
        TIPO_COMPONENTE[c.tipo] ?? c.tipo,
        c.descripcion ?? "",
        c.codigoPatrimonial ?? "",
        c.numeroSerie ?? "",
        c.numeroParte ?? "",
        c.pendiente ? "Pendiente de registrar" : c.porVerificar ? "Pendiente de verificación" : "Registrado",
        c.notaPendiente ?? "",
        c.notaVerificacion ?? "",
        e.notas ?? "",
      ]);
    }
  }
  const csv = generarCsv(
    ["equipo", "numero_caja", "area", "codigo_inventario_equipo", "estado", "ubicacion", "componente", "descripcion", "codigo_inventario", "numero_serie", "numero_parte", "estado_registro", "nota_pendiente", "nota_verificacion", "observaciones"],
    filas,
  );
  const hoy = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="inventario-${hoy}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
