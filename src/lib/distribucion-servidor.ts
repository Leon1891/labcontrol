import type { Prisma } from "@/generated/prisma/client";
import { calcularMovimientos, type CambioDistribucion } from "./distribucion";

type Tx = Prisma.TransactionClient;

/** Error de negocio al guardar la distribución (con indicación de conflicto de versión). */
export class ErrorDistribucion extends Error {
  constructor(
    mensaje: string,
    readonly conflicto = false,
  ) {
    super(mensaje);
  }
}

/**
 * Aplica una nueva distribución DENTRO de la transacción recibida (con el contexto RLS ya
 * establecido). Lo usan la acción del servidor y las pruebas de escenarios, de modo que
 * ambas ejercitan exactamente el mismo código.
 *  1. Concurrencia optimista: la versión enviada debe ser la vigente (si otro administrador
 *     guardó antes, se rechaza y no se pierde nada en silencio). RLS impide además que
 *     alguien sin rol de administrador avance la versión.
 *  2. Se cierran las ubicaciones vigentes de los equipos que cambian y luego se crean las
 *     nuevas: los intercambios son atómicos y los índices únicos parciales impiden dos
 *     equipos en una posición o un equipo en dos posiciones.
 *  3. Cada movimiento queda en la auditoría (equipo, posición anterior y nueva, usuario, tipo).
 */
export async function aplicarDistribucion(tx: Tx, usuarioId: string, version: number, cambios: CambioDistribucion[]) {
  const lab = await tx.laboratorio.findFirst({ orderBy: { creadoEn: "asc" }, select: { id: true } });
  if (!lab) throw new ErrorDistribucion("No hay un laboratorio registrado.");
  const avance = await tx.laboratorio.updateMany({ where: { id: lab.id, versionDistribucion: version }, data: { versionDistribucion: { increment: 1 } } });
  if (avance.count !== 1) throw new ErrorDistribucion("Otra persona guardó cambios en la distribución mientras editabas. Recarga para ver la versión actual.", true);

  const equipos = await tx.estacion.findMany({
    where: { laboratorioId: lab.id, esExterna: false },
    select: { id: true, codigo: true, ubicaciones: { where: { hasta: null }, select: { id: true, posicionId: true } } },
  });
  const actual = new Map(equipos.map((e) => [e.id, e.ubicaciones[0]?.posicionId ?? null]));
  const calculo = calcularMovimientos(actual, cambios);
  if (!calculo.ok) throw new ErrorDistribucion(calculo.error);
  if (calculo.movimientos.length === 0) throw new ErrorDistribucion("No hay cambios que guardar.");

  const posiciones = await tx.posicion.findMany({ where: { area: { laboratorioId: lab.id } }, select: { id: true, codigo: true } });
  const codigoPos = new Map(posiciones.map((p) => [p.id, p.codigo]));
  for (const m of calculo.movimientos) if (m.hacia && !codigoPos.has(m.hacia)) throw new ErrorDistribucion("Una de las posiciones no existe.");
  const codigoEq = new Map(equipos.map((e) => [e.id, e.codigo]));

  // Serializa con quien intente iniciar un uso en estos equipos al mismo tiempo.
  for (const m of calculo.movimientos) await tx.$executeRaw`SELECT lc.bloquear_estacion(${m.estacionId}::uuid)`;
  // Un equipo con un uso abierto no se mueve ni se retira (el trigger lo vuelve a validar).
  const enUso = await tx.sesionUso.findFirst({ where: { estacionId: { in: calculo.movimientos.map((m) => m.estacionId) }, finEn: null }, select: { estacionId: true } });
  if (enUso) throw new ErrorDistribucion(`La computadora ${codigoEq.get(enUso.estacionId)} tiene una sesión de uso abierta. Ciérrala antes de moverla.`);

  const ahora = new Date();
  await tx.ubicacionEstacion.updateMany({
    where: { estacionId: { in: calculo.movimientos.map((m) => m.estacionId) }, hasta: null },
    data: { hasta: ahora },
  });
  for (const m of calculo.movimientos) {
    if (m.hacia) {
      await tx.ubicacionEstacion.create({ data: { estacionId: m.estacionId, posicionId: m.hacia, movimiento: m.tipo, usuarioId, desde: ahora } });
    }
  }
  // createMany (sin RETURNING): la auditoría solo la lee el administrador.
  await tx.auditoria.createMany({
    data: calculo.movimientos.map((m) => ({
      usuarioId,
      accion: "EQUIPO_REUBICADO",
      entidad: "estacion",
      entidadId: m.estacionId,
      detalles: {
        equipo: codigoEq.get(m.estacionId) ?? null,
        tipo: m.tipo,
        posicionAnterior: m.desde ? (codigoPos.get(m.desde) ?? null) : null,
        posicionNueva: m.hacia ? (codigoPos.get(m.hacia) ?? null) : null,
        version: version + 1,
      },
    })),
  });
  return { movimientos: calculo.movimientos, version: version + 1 };
}

/** Traduce los errores de los triggers de PostgreSQL a mensajes para la persona. */
export function mensajeBD(e: unknown): string | null {
  const texto = `${e instanceof Error ? e.message : ""} ${JSON.stringify((e as { meta?: unknown })?.meta ?? "")}`;
  if (texto.includes("EQUIPO_EN_USO")) return "Una de las computadoras tiene una sesión de uso abierta. Ciérrala antes de moverla.";
  if (texto.includes("ZONA_NO_PERMITIDA")) return "Ese equipo no puede ubicarse en esa zona (las estaciones y los equipos de prácticas tienen áreas separadas).";
  if (texto.includes("POSICION_INACTIVA")) return "La posición elegida no está disponible.";
  if (texto.includes("EQUIPO_NO_UBICABLE")) return "Los equipos externos o dados de baja no se ubican en el mapa.";
  return null;
}
