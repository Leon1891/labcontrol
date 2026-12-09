import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { DOMINIOS_DOCENTES_PREDETERMINADOS, DOMINIOS_ESTUDIANTES_PREDETERMINADOS, parsearDominios, PATRON_DOMINIO } from "@/lib/correo";
import { esCidrValido, VENTANA_QR_PREDETERMINADA_S } from "@/lib/qr";

/** Lista de dominios separada por comas; vacía o ausente = valores predeterminados. */
const listaDominios = (predeterminados: readonly string[]) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === "" ? [...predeterminados] : parsearDominios(v)))
    .pipe(z.array(z.string().regex(PATRON_DOMINIO, "Dominio de correo inválido")).min(1));

const esquema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET debe tener al menos 32 caracteres"),
  OTP_HMAC_SECRET: z.string().min(32, "OTP_HMAC_SECRET debe tener al menos 32 caracteres"),
    // ACC-03: firma del QR del laboratorio. Opcional: si falta, se deriva de OTP_HMAC_SECRET.
  QR_SECRETO: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined))
    .pipe(z.string().min(32, "QR_SECRETO debe tener al menos 32 caracteres").optional()),
  // ACC-04: el QR de estudiantes cambia cada QR_VENTANA_SEGUNDOS.
  QR_VENTANA_SEGUNDOS: z.coerce.number().int().min(15).max(600).default(VENTANA_QR_PREDETERMINADA_S),
  // ACC-04: redes IPv4 del laboratorio (CIDR, separadas por comas). Vacío = sin restricción.
  // Solo se aplica con CONFIAR_PROXY=true (detrás de Nginx), porque sin proxy la IP no es fiable.
  LAB_REDES_PERMITIDAS: z
    .string()
    .optional()
    .transform((v) => (v ?? "").split(",").map((r) => r.trim()).filter(Boolean))
    .pipe(z.array(z.string().refine(esCidrValido, "Red inválida en LAB_REDES_PERMITIDAS (use CIDR IPv4, p. ej. 10.20.0.0/16)"))),
  // ACC-04 y ACC-11: confiar en X-Real-IP / X-Forwarded-For solo detrás de Nginx.
  CONFIAR_PROXY: z.enum(["true", "false"]).default("false"),
  // ACC-06: un uso abierto más de estas horas se cierra automáticamente al consultar el mapa.
  USO_MAX_HORAS: z.coerce.number().int().min(1).max(24).default(8),
  MAIL_HOST: z.string().default("127.0.0.1"),
  MAIL_PORT: z.coerce.number().int().positive().default(1025),
  MAIL_SECURE: z.enum(["true", "false"]).default("false"),
  MAIL_USER: z.string().optional(),
  MAIL_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().default("LabControl <no-responder@labcontrol.local>"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  // Modo presentación: correo EXACTO (no institucional) de la única cuenta de administrador de
  // presentación. Vacío = desactivado. Lo escribe scripts/registrar-administrador.ts --presentacion.
  ADMIN_CORREO_PRESENTACION: z
    .string()
    .optional()
    .transform((v) => (v ?? "").trim().toLowerCase())
    .pipe(z.union([z.literal(""), z.email("ADMIN_CORREO_PRESENTACION no es un correo válido")])),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  // ACC-02: dominios institucionales (pendientes de confirmar con la institución)
  DOMINIOS_DOCENTES: listaDominios(DOMINIOS_DOCENTES_PREDETERMINADOS),
  DOMINIOS_ESTUDIANTES: listaDominios(DOMINIOS_ESTUDIANTES_PREDETERMINADOS),
}).refine((e) => !e.DOMINIOS_DOCENTES.some((d) => e.DOMINIOS_ESTUDIANTES.includes(d)), {
  message: "Un dominio no puede ser docente y estudiantil a la vez",
  path: ["DOMINIOS_ESTUDIANTES"],
});

let cache: z.infer<typeof esquema> | null = null;

/** Variables de entorno validadas (se evalúan en tiempo de ejecución, no en compilación). */
export function env() {
  if (!cache) cache = esquema.parse(process.env);
  return cache;
}

export const esProduccion = () => env().NODE_ENV === "production";

/** Secreto del QR: QR_SECRETO o, si no está configurado, uno derivado de OTP_HMAC_SECRET. */
export function secretoQr(): string {
  return env().QR_SECRETO ?? createHmac("sha256", env().OTP_HMAC_SECRET).update("labcontrol:qr").digest("base64url");
}
