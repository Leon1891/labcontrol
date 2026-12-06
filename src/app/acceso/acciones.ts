"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { correoInstitucionalSchema, mensajeDominioDocente } from "@/lib/correo";
import { env } from "@/lib/env";
import { permitirSolicitud } from "@/lib/limite";
import { OTP_VENTANA_MS } from "@/lib/auth/otp";
import { ipCliente } from "@/lib/auth/sesion";
import { cerrarSesionActual, emitirCodigo, verificarEIniciarSesion } from "@/lib/auth/flujo";

export type EstadoAcceso = { paso: "correo" | "codigo"; correo?: string; mensaje?: string; error?: string };

const MENSAJE_NEUTRO =
  "Si el correo está autorizado, recibirás un código de 6 dígitos. Revisa tu bandeja de entrada.";

const correoDocente = () => correoInstitucionalSchema(env().DOMINIOS_DOCENTES, mensajeDominioDocente(env().DOMINIOS_DOCENTES));

/**
 * Paso 1: solicitar código. La respuesta es idéntica para correos autorizados y no
 * autorizados, de modo que no se revela qué correos están registrados.
 */
export async function solicitarCodigo(_: EstadoAcceso, form: FormData): Promise<EstadoAcceso> {
  const v = correoDocente().safeParse(form.get("correo"));
  if (!v.success) return { paso: "correo", error: v.error.issues[0]?.message };
  const correo = v.data;
  const ip = await ipCliente();
  if (!permitirSolicitud(`otp-ip:${ip}`, 20, OTP_VENTANA_MS)) {
    return { paso: "correo", error: "Demasiadas solicitudes desde esta red. Intenta en unos minutos." };
  }
  await emitirCodigo({ correo, ip });
  return { paso: "codigo", correo, mensaje: MENSAJE_NEUTRO };
}

const verificarSchema = () => z.object({
  correo: correoDocente(),
  codigo: z.string().trim().regex(/^\d{6}$/, "El código tiene 6 dígitos."),
});

/** Paso 2: verificar el código y emitir el JWT de corta duración y la sesión revocable. */
export async function verificarCodigo(_: EstadoAcceso, form: FormData): Promise<EstadoAcceso> {
  const v = verificarSchema().safeParse({ correo: form.get("correo"), codigo: form.get("codigo") });
  const correoForm = typeof form.get("correo") === "string" ? String(form.get("correo")) : undefined;
  if (!v.success) return { paso: "codigo", correo: correoForm, error: v.error.issues[0]?.message };
  const { correo, codigo } = v.data;
  const ip = await ipCliente();
  if (!permitirSolicitud(`verificar-ip:${ip}`, 30, OTP_VENTANA_MS)) {
    return { paso: "codigo", correo, error: "Demasiados intentos. Intenta en unos minutos." };
  }
  const agente = ((await headers()).get("user-agent") ?? "").slice(0, 300);
  const rol = await verificarEIniciarSesion({ correo, codigo, ip, agente });
  if (!rol) return { paso: "codigo", correo, error: "Código inválido o vencido. Verifica e inténtalo de nuevo." };
  redirect(rol === "ESTUDIANTE" ? "/registro" : "/");
}

export async function cerrarSesion() {
  await cerrarSesionActual();
  redirect("/acceso");
}