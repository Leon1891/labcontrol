-- Revisión del PR #34 (mejora 1): la cuenta ESTUDIANTE se crea al VERIFICAR el código, no al
-- solicitarlo. Mientras tanto, el código queda asociado al correo estudiantil (registro pendiente).

-- AlterTable
ALTER TABLE "codigos_otp" ADD COLUMN     "correo" VARCHAR(254),
ALTER COLUMN "usuario_id" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "codigos_otp_correo_creado_en_idx" ON "codigos_otp"("correo", "creado_en");

-- Cada código pertenece a una cuenta existente O a un registro pendiente, nunca a ambos ni a ninguno.
ALTER TABLE "codigos_otp" ADD CONSTRAINT "codigos_otp_titular"
  CHECK (("usuario_id" IS NULL) <> ("correo" IS NULL));

-- Un registro pendiente solo puede ser de un correo estudiantil normalizado (mismo dominio que el
-- CHECK usuarios_correo_segun_rol; cambiar los dominios exige una migración, ver docs/SEGURIDAD.md).
ALTER TABLE "codigos_otp" ADD CONSTRAINT "codigos_otp_correo_estudiantil"
  CHECK ("correo" IS NULL OR "correo" ~ '^[a-z0-9._%+-]+@unah\.hn$');