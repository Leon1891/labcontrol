-- AlterTable
ALTER TABLE "componentes" ADD COLUMN     "actualizado_por_id" UUID,
ADD COLUMN     "nota_verificacion" VARCHAR(300),
ADD COLUMN     "por_verificar" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "componentes_pendiente_idx" ON "componentes"("pendiente");

-- CreateIndex
CREATE INDEX "componentes_por_verificar_idx" ON "componentes"("por_verificar");

-- AddForeignKey
ALTER TABLE "componentes" ADD CONSTRAINT "componentes_actualizado_por_id_fkey" FOREIGN KEY ("actualizado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============ Estados del inventario pendiente ============
-- «Pendiente de registrar» (pendiente): el componente no tiene código individual.
-- «Pendiente de verificación» (por_verificar): tiene código, pero falta confirmarlo físicamente.
-- La palabra «Pendiente» nunca se guarda como código: el estado vive en columnas propias.

-- Un código no puede ser vacío ni un marcador de texto.
ALTER TABLE "componentes" ADD CONSTRAINT "componentes_codigos_reales" CHECK (
  ("codigo_patrimonial" IS NULL OR (btrim("codigo_patrimonial") <> '' AND "codigo_patrimonial" !~* '(pendiente|sin c[oó]digo|por (registrar|verificar))'))
  AND ("numero_serie" IS NULL OR (btrim("numero_serie") <> '' AND "numero_serie" !~* '(pendiente|sin c[oó]digo|por (registrar|verificar))'))
);
ALTER TABLE "estaciones" ADD CONSTRAINT "estaciones_codigo_real" CHECK (
  "codigo_patrimonial" IS NULL OR (btrim("codigo_patrimonial") <> '' AND "codigo_patrimonial" !~* '(pendiente|sin c[oó]digo|por (registrar|verificar))')
);

-- El número de serie identifica una unidad: no puede repetirse (sin distinguir mayúsculas).
CREATE UNIQUE INDEX "componentes_numero_serie_unico" ON "componentes" (upper(btrim("numero_serie"))) WHERE "numero_serie" IS NOT NULL;

-- El estado «pendiente de registrar» se deriva SIEMPRE de los códigos: los indicadores se
-- actualizan solos cuando alguien completa un código, y no puede quedar incoherente.
CREATE FUNCTION lc.componente_estado_registro() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW."pendiente" := (NEW."codigo_patrimonial" IS NULL AND NEW."numero_serie" IS NULL);
  IF NOT NEW."pendiente" THEN
    NEW."nota_pendiente" := NULL;
  ELSE
    -- Sin código no hay nada que verificar.
    NEW."por_verificar" := false;
  END IF;
  IF NOT NEW."por_verificar" THEN
    NEW."nota_verificacion" := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "componentes_estado_registro"
  BEFORE INSERT OR UPDATE ON "componentes"
  FOR EACH ROW EXECUTE FUNCTION lc.componente_estado_registro();

-- Coherencia de los registros existentes.
SELECT set_config('lc.contexto', 'mantenimiento', false);
UPDATE "componentes" SET "pendiente" = "pendiente";
SELECT set_config('lc.contexto', '', false);
