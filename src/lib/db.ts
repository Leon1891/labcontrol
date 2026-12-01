import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { env } from "./env";

export type Tx = Prisma.TransactionClient;

const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

function crearCliente() {
  const adapter = new PrismaPg({ connectionString: env().DATABASE_URL, max: 10 });
  return new PrismaClient({ adapter });
}

function cliente(): PrismaClient {
  if (!globalParaPrisma.prisma) globalParaPrisma.prisma = crearCliente();
  return globalParaPrisma.prisma;
}

/**
 * Contexto de autorización para Row Level Security.
 *  - usuario: identificador obtenido de un JWT verificado y una sesión válida.
 *    El rol NO se envía: PostgreSQL lo deriva de la tabla usuarios.
 *  - sistema: operaciones previas a la autenticación (OTP) o con token de captura.
 */
export type Contexto = { usuarioId: string } | { sistema: true };

/**
 * Ejecuta `fn` dentro de una transacción con el contexto RLS establecido mediante
 * set_config(..., true). El valor es local a la transacción, por lo que se descarta
 * al terminar y no puede filtrarse a otra petición a través del pool de conexiones.
 * Toda consulta de la aplicación debe pasar por aquí: sin contexto, RLS deniega todo.
 */
export async function conContexto<T>(ctx: Contexto, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const usuarioId = "usuarioId" in ctx ? ctx.usuarioId : "";
  const contexto = "sistema" in ctx ? "sistema" : "";
  return cliente().$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('lc.usuario_id', ${usuarioId}, true), set_config('lc.contexto', ${contexto}, true)`;
      return fn(tx);
    },
    { maxWait: 5000, timeout: 15000 },
  );
}

/** Indica si un error de Prisma corresponde a una violación de unicidad. */
export function esErrorUnico(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && (e as { code: string }).code === "P2002";
}

/** Campos involucrados en una violación de unicidad (si Prisma los informa). */
export function camposErrorUnico(e: unknown): string {
  const meta = (e as { meta?: { target?: unknown; driverAdapterError?: { cause?: { constraint?: { fields?: string[]; index?: string } } } } }).meta;
  const t = meta?.target;
  if (Array.isArray(t)) return t.join(",");
  if (typeof t === "string") return t;
  const c = meta?.driverAdapterError?.cause?.constraint;
  return [...(c?.fields ?? []), c?.index ?? ""].join(",");
}
