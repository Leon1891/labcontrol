-- CreateEnum
CREATE TYPE "TipoEventoIncidencia" AS ENUM ('ESTADO', 'COMENTARIO', 'ASIGNACION');

-- AlterTable
ALTER TABLE "incidencias" ADD COLUMN     "actualizada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "asignada_a_id" UUID;

-- CreateTable
CREATE TABLE "incidencias_eventos" (
    "id" UUID NOT NULL,
    "incidencia_id" UUID NOT NULL,
    "usuario_id" UUID,
    "tipo" "TipoEventoIncidencia" NOT NULL,
    "estado_anterior" "EstadoIncidencia",
    "estado_nuevo" "EstadoIncidencia",
    "comentario" VARCHAR(1000),
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incidencias_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "incidencias_eventos_incidencia_id_creado_en_idx" ON "incidencias_eventos"("incidencia_id", "creado_en");

-- CreateIndex
CREATE INDEX "incidencias_estado_creada_en_idx" ON "incidencias"("estado", "creada_en");

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_asignada_a_id_fkey" FOREIGN KEY ("asignada_a_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias_eventos" ADD CONSTRAINT "incidencias_eventos_incidencia_id_fkey" FOREIGN KEY ("incidencia_id") REFERENCES "incidencias"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias_eventos" ADD CONSTRAINT "incidencias_eventos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Integridad de la línea de tiempo: un cambio de estado debe indicar de dónde y a dónde,
-- y los comentarios y asignaciones no pueden ir vacíos.
ALTER TABLE "incidencias_eventos" ADD CONSTRAINT "incidencias_eventos_estado_completo"
  CHECK ("tipo" <> 'ESTADO' OR ("estado_anterior" IS NOT NULL AND "estado_nuevo" IS NOT NULL AND "estado_anterior" <> "estado_nuevo"));
ALTER TABLE "incidencias_eventos" ADD CONSTRAINT "incidencias_eventos_texto_requerido"
  CHECK ("tipo" = 'ESTADO' OR length(btrim("comentario")) > 0);
  
-- La línea de tiempo es inmutable: la aplicación solo puede leer e insertar.
GRANT SELECT, INSERT ON "incidencias_eventos" TO labcontrol_app;

ALTER TABLE "incidencias_eventos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "incidencias_eventos" FORCE ROW LEVEL SECURITY;

CREATE POLICY mantenimiento ON "incidencias_eventos" FOR ALL TO labcontrol_migrator
  USING (lc.es_mantenimiento()) WITH CHECK (lc.es_mantenimiento());

-- Solo el personal ve la línea de tiempo; el estudiante ve únicamente el estado de la incidencia (mapa).
CREATE POLICY incidencias_eventos_select ON "incidencias_eventos" FOR SELECT TO labcontrol_app
  USING (lc.es_personal());
-- Cada evento se registra a nombre de quien lo ejecuta.
CREATE POLICY incidencias_eventos_insert ON "incidencias_eventos" FOR INSERT TO labcontrol_app
  WITH CHECK (lc.es_personal() AND "usuario_id" = lc.usuario_actual());

-- Antes solo el ADMINISTRADOR podía modificar incidencias; ahora todo el personal.
DROP POLICY incidencias_update ON "incidencias";
CREATE POLICY incidencias_update ON "incidencias" FOR UPDATE TO labcontrol_app
  USING (lc.es_personal()) WITH CHECK (lc.es_personal());

-- Al resolver, el ingeniero registra su propio mantenimiento (la política administrativa sigue vigente).
CREATE POLICY mantenimientos_insert_personal ON "mantenimientos" FOR INSERT TO labcontrol_app
  WITH CHECK (lc.es_personal() AND "realizado_por_id" = lc.usuario_actual());

