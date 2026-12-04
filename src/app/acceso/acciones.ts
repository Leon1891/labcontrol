"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { conContexto } from "@/lib/db";
import { correoInstitucionalSchema, mensajeDominioDocente } from "@/lib/correo";
import { env } from "@/lib/env";
import { auditar } from "@/lib/auditoria";
import { enviarCodigoAcceso } from "@/lib/mail";
import { permitirSolicitud } from "@/lib/limite";
import {
  codigoCoincide,
  generarCodigo,
  hmacCodigo,
  OTP_MAX_INTENTOS,
  OTP_MAX_POR_VENTANA,
  OTP_REENVIO_MIN_MS,
  OTP_VENTANA_MS,
  OTP_VIGENCIA_MS,
} from "@/lib/auth/otp";
import {
  COOKIE_ACCESO,
  COOKIE_SESION,
  DURACION_ACCESO_S,
  DURACION_SESION_S,
  firmarToken,
  opcionesCookie,
  verificarToken,
} from "@/lib/auth/jwt";

export type EstadoAcceso = { paso: "correo" | "codigo"; correo?: string; mensaje?: string; error?: string };

const MENSAJE_NEUTRO =
  "Si el correo está autorizado, recibirás un código de 6 dígitos. Revisa tu bandeja de entrada.";

async function ip() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? "local").trim().slice(0, 64);
}

/**
 * Paso 1: solicitar código. La respuesta es idéntica para correos autorizados y no
 * autorizados, de modo que no se revela qué correos están registrados.
 */
export async function solicitarCodigo(_: EstadoAcceso, form: FormData): Promise<EstadoAcceso> {
  const dominios = env().DOMINIOS_DOCENTES;
  const v = correoInstitucionalSchema(dominios, mensajeDominioDocente(dominios)).safeParse(form.get("correo"));
  if (!v.success) return { paso: "correo", error: v.error.issues[0]?.message };
  const correo = v.data;
  const dirIp = await ip();
  if (!permitirSolicitud(`otp-ip:${dirIp}`, 20, OTP_VENTANA_MS)) {
    return { paso: "correo", error: "Demasiadas solicitudes desde esta red. Intenta en unos minutos." };
  }

  try {
    const envio = await conContexto({ sistema: true }, async (tx) => {
      const usuario = await tx.usuario.findUnique({ where: { correo } });
      if (!usuario || !usuario.activo) return null;
      const desde = new Date(Date.now() - OTP_VENTANA_MS);
      const recientes = await tx.codigoOtp.findMany({
        where: { usuarioId: usuario.id, creadoEn: { gt: desde } },
        orderBy: { creadoEn: "desc" },
        select: { creadoEn: true },
      });
      if (recientes.length >= OTP_MAX_POR_VENTANA) return null;
      if (recientes[0] && Date.now() - recientes[0].creadoEn.getTime() < OTP_REENVIO_MIN_MS) return null;
      // Un nuevo código invalida los anteriores.
      await tx.codigoOtp.updateMany({ where: { usuarioId: usuario.id, usadoEn: null }, data: { usadoEn: new Date() } });
      const id = randomUUID();
      const codigo = generarCodigo();
      await tx.codigoOtp.create({
        data: { id, usuarioId: usuario.id, codigoHmac: hmacCodigo(id, codigo), expiraEn: new Date(Date.now() + OTP_VIGENCIA_MS), ip: dirIp },
      });
      await auditar(tx, { usuarioId: usuario.id, accion: "OTP_SOLICITADO", entidad: "usuario", entidadId: usuario.id, ip: dirIp });
      return { correo: usuario.correo, codigo };
    });
    if (envio) await enviarCodigoAcceso(envio.correo, envio.codigo, OTP_VIGENCIA_MS / 60000);
  } catch (e) {
    console.error("[acceso] error al solicitar código", e);
  }
  return { paso: "codigo", correo, mensaje: MENSAJE_NEUTRO };
}

const verificarSchema = () => z.object({
  correo: correoInstitucionalSchema(env().DOMINIOS_DOCENTES, mensajeDominioDocente(env().DOMINIOS_DOCENTES)),
  codigo: z.string().trim().regex(/^\d{6}$/, "El código tiene 6 dígitos."),
});

/** Paso 2: verificar el código y emitir el JWT de corta duración y la sesión revocable. */
export async function verificarCodigo(_: EstadoAcceso, form: FormData): Promise<EstadoAcceso> {
  const v = verificarSchema().safeParse({ correo: form.get("correo"), codigo: form.get("codigo") });
  const correoForm = typeof form.get("correo") === "string" ? String(form.get("correo")) : undefined;
  if (!v.success) return { paso: "codigo", correo: correoForm, error: v.error.issues[0]?.message };
  const { correo, codigo } = v.data;
  const dirIp = await ip();
  if (!permitirSolicitud(`verificar-ip:${dirIp}`, 30, OTP_VENTANA_MS)) {
    return { paso: "codigo", correo, error: "Demasiados intentos. Intenta en unos minutos." };
  }
  const agente = ((await headers()).get("user-agent") ?? "").slice(0, 300);
  const INVALIDO = "Código inválido o vencido. Verifica e inténtalo de nuevo.";

  const sesion = await conContexto({ sistema: true }, async (tx) => {
    const usuario = await tx.usuario.findUnique({ where: { correo } });
    if (!usuario || !usuario.activo) return null;
    const otp = await tx.codigoOtp.findFirst({
      where: { usuarioId: usuario.id, usadoEn: null, expiraEn: { gt: new Date() } },
      orderBy: { creadoEn: "desc" },
    });
    if (!otp || otp.intentos >= OTP_MAX_INTENTOS) return null;
    if (!codigoCoincide(otp.id, codigo, otp.codigoHmac)) {
      const intentos = otp.intentos + 1;
      await tx.codigoOtp.update({
        where: { id: otp.id },
        // Al agotar los intentos el código queda inutilizable.
        data: { intentos, usadoEn: intentos >= OTP_MAX_INTENTOS ? new Date() : undefined },
      });
      return null;
    }
    const consumo = await tx.codigoOtp.updateMany({ where: { id: otp.id, usadoEn: null }, data: { usadoEn: new Date() } });
    if (consumo.count !== 1) return null;
    const s = await tx.sesionAuth.create({
      data: { usuarioId: usuario.id, expiraEn: new Date(Date.now() + DURACION_SESION_S * 1000), ip: dirIp, userAgent: agente },
    });
    await auditar(tx, { usuarioId: usuario.id, accion: "INICIO_SESION", entidad: "sesion", entidadId: s.id, ip: dirIp });
    return { sid: s.id, sub: usuario.id };
  });

  if (!sesion) return { paso: "codigo", correo, error: INVALIDO };

  const c = await cookies();
  c.set(COOKIE_ACCESO, await firmarToken({ ...sesion, typ: "acceso" }, DURACION_ACCESO_S), opcionesCookie(DURACION_ACCESO_S));
  c.set(COOKIE_SESION, await firmarToken({ ...sesion, typ: "renovacion" }, DURACION_SESION_S), opcionesCookie(DURACION_SESION_S));
  redirect("/");
}

export async function cerrarSesion() {
  const c = await cookies();
  const token = c.get(COOKIE_SESION)?.value ?? c.get(COOKIE_ACCESO)?.value;
  const carga = token ? (await verificarToken(token, "renovacion")) ?? (await verificarToken(token, "acceso")) : null;
  if (carga) {
    await conContexto({ usuarioId: carga.sub }, async (tx) => {
      await tx.sesionAuth.updateMany({ where: { id: carga.sid, usuarioId: carga.sub, revocadaEn: null }, data: { revocadaEn: new Date() } });
      await auditar(tx, { usuarioId: carga.sub, accion: "CIERRE_SESION", entidad: "sesion", entidadId: carga.sid });
    }).catch(() => undefined);
  }
  c.delete(COOKIE_ACCESO);
  c.delete(COOKIE_SESION);
  redirect("/acceso");
}
