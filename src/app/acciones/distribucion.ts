"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { conContexto, esErrorUnico } from "@/lib/db";
import { aplicarDistribucion, ErrorDistribucion, mensajeBD } from "@/lib/distribucion-servidor";

export type ResultadoDistribucion = { ok?: boolean; error?: string; mensaje?: string; version?: number; conflicto?: boolean };

const esquema = z.object({
  version: z.number().int().min(0),
  cambios: z
    .array(z.object({ estacionId: z.string().uuid(), posicionId: z.string().uuid().nullable() }))
    .min(1, "No hay cambios que guardar.")
    .max(200),
});

/** Guarda la nueva distribución del mapa en una transacción (ver aplicarDistribucion). */
export async function guardarDistribucion(entrada: { version: number; cambios: { estacionId: string; posicionId: string | null }[] }): Promise<ResultadoDistribucion> {
  const u = await obtenerUsuario();
  if (!u || u.rol !== "ADMINISTRADOR") return { error: "Solo un administrador puede modificar la distribución del mapa." };
  const v = esquema.safeParse(entrada);
  if (!v.success) return { error: v.error.issues[0]?.message ?? "Datos no válidos." };

  try {
    const r = await conContexto({ usuarioId: u.id }, (tx) => aplicarDistribucion(tx, u.id, v.data.version, v.data.cambios));
    revalidatePath("/laboratorio");
    revalidatePath("/inventario", "layout");
    revalidatePath("/");
    const n = r.movimientos.length;
    return { ok: true, version: r.version, mensaje: `Distribución guardada (${n} movimiento${n === 1 ? "" : "s"}).` };
  } catch (e) {
    if (e instanceof ErrorDistribucion) return { error: e.message, conflicto: e.conflicto };
    const bd = mensajeBD(e);
    if (bd) return { error: bd };
    if (esErrorUnico(e)) return { error: "Otra persona ocupó una de esas posiciones al mismo tiempo. Recarga e inténtalo de nuevo.", conflicto: true };
    console.error("[distribucion] error al guardar", e);
    return { error: "No se pudo guardar la distribución." };
  }
}
