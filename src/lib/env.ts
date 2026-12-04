import "server-only";
import { z } from "zod";
import { DOMINIOS_DOCENTES_PREDETERMINADOS, DOMINIOS_ESTUDIANTES_PREDETERMINADOS, parsearDominios, PATRON_DOMINIO } from "@/lib/correo";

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
  MAIL_HOST: z.string().default("127.0.0.1"),
  MAIL_PORT: z.coerce.number().int().positive().default(1025),
  MAIL_SECURE: z.enum(["true", "false"]).default("false"),
  MAIL_USER: z.string().optional(),
  MAIL_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().default("LabControl <no-responder@labcontrol.local>"),
  APP_URL: z.string().url().default("http://localhost:3000"),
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
