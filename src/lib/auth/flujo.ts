import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { conContexto } from "../db";
import { auditar } from "../auditoria";
import { enviarCodigoAcceso } from "../mail";
import { nombreDesdeCorreo } from "../correo";
import type { Rol } from "@/generated/prisma/enums";
import {
  codigoCoincide,
  generarCodigo,
  hmacCodigo,
  OTP_MAX_INTENTOS,
  OTP_MAX_POR_VENTANA,
  OTP_REENVIO_MIN_MS,
  OTP_VENTANA_MS,
  OTP_VIGENCIA_MS,
} from "./otp";
import {
  COOKIE_ACCESO,
  COOKIE_SESION,
  DURACION_ACCESO_S,
  DURACION_SESION_S,
  firmarToken,
  opcionesCookie,
  verificarToken,
} from "./jwt";

/**
 * Mecanismo ÚNICO de autenticación (código de un solo uso por correo + JWT + sesión
 * revocable). Lo usan el acceso docente (/acceso) y el registro de estudiantes por QR
 * (/registro). Cada ruta valida su propio dominio de correo antes de llamar aquí.
 */

/** Los estudiantes tienen una sesión más corta (registro desde el teléfono). */
export const DURACION_SESION_ESTUDIANTE_S = 4 * 60 * 60;
export const duracionSesion = (rol: Rol) => (rol === "ESTUDIANTE" ? DURACION_SESION_ESTUDIANTE_S : DURACION_SESION_S);

/**
 * Genera y envía un código. No revela si el correo existe: el llamador responde siempre
 * con el mismo mensaje. Con registrarEstudiante y sin cuenta, el código queda asociado al
 * correo (registro pendiente): la cuenta ESTUDIANTE se crea solo al verificarlo.
 */
export async function emitirCodigo({ correo, ip, registrarEstudiante = false }: { correo: string; ip: string; registrarEstudiante?: boolean }) {
  try {
    const envio = await conContexto({ sistema: true }, async (tx) => {
      const usuario = await tx.usuario.findUnique({ where: { correo } });
      if (usuario && !usuario.activo) return null;
      if (!usuario && !registrarEstudiante) return null;
      // Titular del código: la cuenta existente o, en un registro nuevo, el correo.
      const titular = usuario ? { usuarioId: usuario.id } : { correo, usuarioId: null };
      const desde = new Date(Date.now() - OTP_VENTANA_MS);
      const recientes = await tx.codigoOtp.findMany({
        where: { ...titular, creadoEn: { gt: desde } },
        orderBy: { creadoEn: "desc" },
        select: { creadoEn: true },
      });
      if (recientes.length >= OTP_MAX_POR_VENTANA) return null;
      if (recientes[0] && Date.now() - recientes[0].creadoEn.getTime() < OTP_REENVIO_MIN_MS) return null;
      // Un nuevo código invalida los anteriores.
      await tx.codigoOtp.updateMany({ where: { ...titular, usadoEn: null }, data: { usadoEn: new Date() } });
      const id = randomUUID();
      const codigo = generarCodigo();
      await tx.codigoOtp.create({
        data: { id, ...titular, codigoHmac: hmacCodigo(id, codigo), expiraEn: new Date(Date.now() + OTP_VIGENCIA_MS), ip },
      });
      await auditar(tx, {
        usuarioId: usuario?.id,
        accion: usuario ? "OTP_SOLICITADO" : "OTP_SOLICITADO_REGISTRO",
        entidad: usuario ? "usuario" : "registro",
        entidadId: usuario?.id,
        ip,
      });
      return { correo, codigo };
    });
    if (envio) await enviarCodigoAcceso(envio.correo, envio.codigo, OTP_VIGENCIA_MS / 60000);
  } catch (e) {
    console.error("[acceso] error al solicitar código", e);
  }
}

/**
 * Verifica el código y, si es correcto, crea la sesión revocable y las cookies.
 * Con registrarEstudiante, un código de registro pendiente correcto crea la cuenta ESTUDIANTE.
 * Devuelve el rol del usuario (para decidir a dónde redirigir) o null si el código no es válido.
 */
export async function verificarEIniciarSesion({ correo, codigo, ip, agente, registrarEstudiante = false }: { correo: string; codigo: string; ip: string; agente: string; registrarEstudiante?: boolean }): Promise<Rol | null> {
  const sesion = await conContexto({ sistema: true }, async (tx) => {
    let usuario = await tx.usuario.findUnique({ where: { correo } });
    if (usuario && !usuario.activo) return null;
    if (!usuario && !registrarEstudiante) return null;
    const titular = usuario ? { usuarioId: usuario.id } : { correo, usuarioId: null };
    const otp = await tx.codigoOtp.findFirst({
      where: { ...titular, usadoEn: null, expiraEn: { gt: new Date() } },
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
    if (!usuario) {
      // Revisión del PR #34: la cuenta se crea aquí, con el correo ya comprobado.
      usuario = await tx.usuario.create({ data: { correo, nombre: nombreDesdeCorreo(correo), rol: "ESTUDIANTE" } });
      await auditar(tx, { usuarioId: usuario.id, accion: "ESTUDIANTE_REGISTRADO", entidad: "usuario", entidadId: usuario.id, ip });
    }
    const s = await tx.sesionAuth.create({
      data: { usuarioId: usuario.id, expiraEn: new Date(Date.now() + duracionSesion(usuario.rol) * 1000), ip, userAgent: agente },
    });
    await auditar(tx, { usuarioId: usuario.id, accion: "INICIO_SESION", entidad: "sesion", entidadId: s.id, ip });
    return { sid: s.id, sub: usuario.id, rol: usuario.rol };
  });
  if (!sesion) return null;

  const duracion = duracionSesion(sesion.rol);
  const c = await cookies();
  c.set(COOKIE_ACCESO, await firmarToken({ sid: sesion.sid, sub: sesion.sub, typ: "acceso" }, DURACION_ACCESO_S), opcionesCookie(DURACION_ACCESO_S));
  c.set(COOKIE_SESION, await firmarToken({ sid: sesion.sid, sub: sesion.sub, typ: "renovacion" }, duracion), opcionesCookie(duracion));
  return sesion.rol;
}

/** Revoca la sesión actual en la base de datos y borra las cookies. */
export async function cerrarSesionActual() {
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
}