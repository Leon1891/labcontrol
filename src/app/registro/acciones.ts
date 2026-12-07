"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { correoInstitucionalSchema, mensajeDominioEstudiante } from "@/lib/correo";
import { env, secretoQr } from "@/lib/env";
import { permitirSolicitud } from "@/lib/limite";
import { esTokenRegistroVigente, ipPermitida } from "@/lib/qr";
import { OTP_VENTANA_MS } from "@/lib/auth/otp";
import { ipCliente } from "@/lib/auth/sesion";
import { cerrarSesionActual, emitirCodigo, verificarEIniciarSesion } from "@/lib/auth/flujo";

export type EstadoRegistro = { paso: "correo" | "codigo"; correo?: string; mensaje?: string; error?: string };

const QR_INVALIDO = "El código QR no es válido o ya no está vigente. Escanea el QR del laboratorio.";
const correoEstudiante = () => correoInstitucionalSchema(env().DOMINIOS_ESTUDIANTES, mensajeDominioEstudiante(env().DOMINIOS_ESTUDIANTES));
const qrValido = (form: FormData) => esTokenRegistroVigente(String(form.get("q") ?? ""), secretoQr(), env().QR_VENTANA_SEGUNDOS);
/** ACC-04: si se configuraron las redes del laboratorio (y hay proxy de confianza), se exige estar en ellas. */
const redPermitida = (ip: string) => env().CONFIAR_PROXY !== "true" || ipPermitida(ip, env().LAB_REDES_PERMITIDAS);
const FUERA_DE_RED = "Para registrarte debes estar conectado a la red del laboratorio.";
/**
 * ACC-03, paso 1: el estudiante escaneó el QR y escribe su correo estudiantil.
 * El QR solo abre el flujo; la identidad se comprueba con el código enviado al correo.
 */
export async function solicitarCodigoEstudiante(_: EstadoRegistro, form: FormData): Promise<EstadoRegistro> {
  if (!qrValido(form)) return { paso: "correo", error: QR_INVALIDO };
  const v = correoEstudiante().safeParse(form.get("correo"));
  if (!v.success) return { paso: "correo", error: v.error.issues[0]?.message };
  const correo = v.data;
  const ip = await ipCliente();
  if (!redPermitida(ip)) return { paso: "correo", error: FUERA_DE_RED };
  if (!permitirSolicitud(`registro-ip:${ip}`, 20, OTP_VENTANA_MS)) {
    return { paso: "correo", error: "Demasiadas solicitudes desde esta red. Intenta en unos minutos." };
  }
  await emitirCodigo({ correo, ip, registrarEstudiante: true });
  return { paso: "codigo", correo, mensaje: "Te enviamos un código de 6 dígitos a tu correo estudiantil. Revisa tu bandeja de entrada." };
}

const verificarSchema = () => z.object({
  correo: correoEstudiante(),
  codigo: z.string().trim().regex(/^\d{6}$/, "El código tiene 6 dígitos."),
});

/**
 * ACC-03, paso 2: verificar el código. Sin código correcto no hay sesión.
 * El QR ya se validó al pedir el código (ACC-04: el QR rota cada minuto y el estudiante
 * puede tardar más en leer su correo); un código estudiantil solo se emite por esa vía.
 */
export async function verificarCodigoEstudiante(_: EstadoRegistro, form: FormData): Promise<EstadoRegistro> {
  const correoForm = typeof form.get("correo") === "string" ? String(form.get("correo")) : undefined;
  const v = verificarSchema().safeParse({ correo: form.get("correo"), codigo: form.get("codigo") });
  if (!v.success) return { paso: "codigo", correo: correoForm, error: v.error.issues[0]?.message };
  const { correo, codigo } = v.data;
  const ip = await ipCliente();
  if (!redPermitida(ip)) return { paso: "codigo", correo, error: FUERA_DE_RED };
  if (!permitirSolicitud(`verificar-ip:${ip}`, 30, OTP_VENTANA_MS)) {
    return { paso: "codigo", correo, error: "Demasiados intentos. Intenta en unos minutos." };
  }
  const agente = ((await headers()).get("user-agent") ?? "").slice(0, 300);
  const rol = await verificarEIniciarSesion({ correo, codigo, ip, agente, registrarEstudiante: true });
  if (!rol) return { paso: "codigo", correo, error: "Código inválido o vencido. Verifica e inténtalo de nuevo." };
  redirect("/registro");
}

export async function salirRegistro() {
  await cerrarSesionActual();
  redirect("/registro");
}