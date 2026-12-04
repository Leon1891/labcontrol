import { NextResponse, type NextRequest } from "next/server";
import { conContexto } from "@/lib/db";
import { capturaSchema, TAMANO_MAXIMO_CAPTURA } from "@/lib/hardware";
import { guardarCaptura, hashToken } from "@/lib/capturas";
import { permitirSolicitud } from "@/lib/limite";
import { ipDesdeCabeceras } from "@/lib/ip";
import { env } from "@/lib/env";

/**
 * Recepción de capturas de hardware enviadas por scripts/capturar-hardware.ps1.
 * Autorización: token temporal (Bearer) de un solo uso, ligado a una estación.
 * No usa cookies, por lo que no es susceptible a CSRF.
 */
export async function POST(req: NextRequest) {
    const ip = ipDesdeCabeceras(req.headers, env().CONFIAR_PROXY === "true");
  if (!permitirSolicitud(`captura:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Demasiadas solicitudes. Intenta más tarde." }, { status: 429 });
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return NextResponse.json({ error: "Autorización ausente o inválida." }, { status: 401 });
  }

  const cuerpo = await req.text();
  if (cuerpo.length > TAMANO_MAXIMO_CAPTURA) {
    return NextResponse.json({ error: "La captura excede el tamaño permitido." }, { status: 413 });
  }
  let json: unknown;
  try {
    json = JSON.parse(cuerpo.replace(/^﻿/, ""));
  } catch {
    return NextResponse.json({ error: "El cuerpo no es JSON válido." }, { status: 400 });
  }
  const datos = capturaSchema.safeParse(json);
  if (!datos.success) {
    return NextResponse.json(
      { error: "La captura no cumple el formato esperado.", detalles: datos.error.issues.slice(0, 5).map((i) => i.path.join(".") + ": " + i.message) },
      { status: 422 },
    );
  }

  const resultado = await conContexto({ sistema: true }, async (tx) => {
    // Consumo atómico del token: solo una petición puede marcarlo como usado.
    const ahora = new Date();
    const registro = await tx.tokenCaptura.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { estacion: { select: { id: true, codigo: true } } },
    });
    if (!registro || registro.usadoEn || registro.expiraEn <= ahora) return null;
    const consumo = await tx.tokenCaptura.updateMany({
      where: { id: registro.id, usadoEn: null, expiraEn: { gt: ahora } },
      data: { usadoEn: ahora },
    });
    if (consumo.count !== 1) return null;
    const g = await guardarCaptura(tx, registro.estacionId, datos.data, "SCRIPT", registro.creadoPorId);
    return { ...g, estacion: registro.estacion.codigo };
  });

  if (!resultado) {
    return NextResponse.json({ error: "La autorización no es válida, ya fue utilizada o venció." }, { status: 401 });
  }
  return NextResponse.json(resultado, { status: 201 });
}
