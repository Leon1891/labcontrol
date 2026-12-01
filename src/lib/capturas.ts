import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { Tx } from "./db";
import { auditar } from "./auditoria";
import { type Captura, huellaHardware, resumenCaptura } from "./hardware";

export const VIGENCIA_TOKEN_CAPTURA_MS = 30 * 60 * 1000;

export function nuevoTokenCaptura() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Guarda una captura conservando el historial y detectando cambios respecto a la anterior. */
export async function guardarCaptura(
  tx: Tx,
  estacionId: string,
  captura: Captura,
  origen: "SCRIPT" | "IMPORTACION",
  usuarioId: string | null,
) {
  const huella = huellaHardware(captura);
  const anterior = await tx.capturaHardware.findFirst({
    where: { estacionId },
    orderBy: { capturadaEn: "desc" },
    select: { huella: true },
  });
  // INSERT sin RETURNING: en contexto "sistema" (token de captura) la fila no es legible.
  const creada = { id: randomUUID() };
  await tx.capturaHardware.createMany({
    data: {
      id: creada.id,
      estacionId,
      origen,
      huella,
      datos: captura as unknown as Prisma.InputJsonValue,
      ...resumenCaptura(captura),
    },
  });
  const cambioDetectado = anterior !== null && anterior.huella !== huella;
  await auditar(tx, {
    usuarioId,
    accion: cambioDetectado ? "CAPTURA_HARDWARE_CON_CAMBIOS" : "CAPTURA_HARDWARE",
    entidad: "estacion",
    entidadId: estacionId,
    detalles: { capturaId: creada.id, origen, cambioDetectado },
  });
  return { id: creada.id, cambioDetectado };
}
