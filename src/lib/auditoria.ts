import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Tx } from "./db";

export type Evento = {
  usuarioId?: string | null;
  accion: string;
  entidad: string;
  entidadId?: string | null;
  detalles?: Prisma.InputJsonValue;
  ip?: string | null;
};

/**
 * Registra un evento inmutable en la tabla de auditoría, dentro de la misma transacción.
 * Se usa createMany (INSERT sin RETURNING): con RLS, RETURNING exigiría además que la
 * fila sea legible por quien la inserta, y la auditoría solo la lee el administrador.
 */
export async function auditar(tx: Tx, e: Evento) {
  await tx.auditoria.createMany({
    data: {
      usuarioId: e.usuarioId ?? null,
      accion: e.accion,
      entidad: e.entidad,
      entidadId: e.entidadId ?? null,
      detalles: e.detalles,
      ip: e.ip ?? null,
    },
  });
}
