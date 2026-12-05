-- Mapa dinámico, equipos de prácticas, mobiliario e importación del inventario real.
-- La computadora (estaciones) queda separada de la posición física (posiciones): la
-- relación vive en ubicaciones_estaciones, con historial completo de reubicaciones.

-- CreateEnum
CREATE TYPE "CategoriaEquipo" AS ENUM ('LABORATORIO', 'PRACTICAS');

-- CreateEnum
CREATE TYPE "MovimientoUbicacion" AS ENUM ('ASIGNACION', 'TRASLADO', 'INTERCAMBIO', 'RETIRO');

-- CreateEnum
CREATE TYPE "TipoMobiliario" AS ENUM ('SILLA', 'MESA', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoMobiliario" AS ENUM ('BUENO', 'DANADO', 'RETIRADO');

-- AlterTable
ALTER TABLE "componentes" ADD COLUMN     "clave_importacion" VARCHAR(80),
ADD COLUMN     "nota_pendiente" VARCHAR(300),
ADD COLUMN     "numero_parte" VARCHAR(60),
ADD COLUMN     "pendiente" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "estaciones" ADD COLUMN     "categoria" "CategoriaEquipo" NOT NULL DEFAULT 'LABORATORIO',
ADD COLUMN     "procedencia" VARCHAR(200);

-- AlterTable
ALTER TABLE "incidencias" ADD COLUMN     "componente_id" UUID,
ADD COLUMN     "solucion" VARCHAR(1000);

-- AlterTable
ALTER TABLE "laboratorios" ADD COLUMN     "version_distribucion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "sesiones_uso" ADD COLUMN     "observaciones" VARCHAR(300),
ADD COLUMN     "posicion_id" UUID,
ADD COLUMN     "responsable_id" UUID;

-- CreateTable
CREATE TABLE "areas" (
    "id" UUID NOT NULL,
    "laboratorio_id" UUID NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "categoria" "CategoriaEquipo" NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "posiciones" (
    "id" UUID NOT NULL,
    "area_id" UUID NOT NULL,
    "codigo" VARCHAR(20) NOT NULL,
    "pos_x" DOUBLE PRECISION NOT NULL,
    "pos_y" DOUBLE PRECISION NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "posiciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ubicaciones_estaciones" (
    "id" UUID NOT NULL,
    "estacion_id" UUID NOT NULL,
    "posicion_id" UUID NOT NULL,
    "desde" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hasta" TIMESTAMPTZ(6),
    "movimiento" "MovimientoUbicacion" NOT NULL,
    "usuario_id" UUID,
    "motivo" VARCHAR(300),

    CONSTRAINT "ubicaciones_estaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mobiliario" (
    "id" UUID NOT NULL,
    "laboratorio_id" UUID,
    "tipo" "TipoMobiliario" NOT NULL,
    "codigo_patrimonial" VARCHAR(60),
    "numero_original" INTEGER,
    "estado" "EstadoMobiliario" NOT NULL DEFAULT 'BUENO',
    "notas" VARCHAR(500),
    "procedencia" VARCHAR(200),
    "clave_importacion" VARCHAR(80),
    "es_sintetico" BOOLEAN NOT NULL DEFAULT false,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mobiliario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "importaciones_inventario" (
    "id" UUID NOT NULL,
    "archivo_nombre" VARCHAR(200) NOT NULL,
    "archivo_sha256" CHAR(64) NOT NULL,
    "usuario_id" UUID,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resumen" JSONB NOT NULL,
    "informe" JSONB NOT NULL,

    CONSTRAINT "importaciones_inventario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "areas_laboratorio_id_codigo_key" ON "areas"("laboratorio_id", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "posiciones_area_id_codigo_key" ON "posiciones"("area_id", "codigo");

-- CreateIndex
CREATE INDEX "ubicaciones_estaciones_estacion_id_desde_idx" ON "ubicaciones_estaciones"("estacion_id", "desde");

-- CreateIndex
CREATE INDEX "ubicaciones_estaciones_posicion_id_desde_idx" ON "ubicaciones_estaciones"("posicion_id", "desde");

-- CreateIndex
CREATE UNIQUE INDEX "mobiliario_codigo_patrimonial_key" ON "mobiliario"("codigo_patrimonial");

-- CreateIndex
CREATE UNIQUE INDEX "mobiliario_clave_importacion_key" ON "mobiliario"("clave_importacion");

-- CreateIndex
CREATE INDEX "mobiliario_tipo_idx" ON "mobiliario"("tipo");

-- CreateIndex
CREATE INDEX "importaciones_inventario_creado_en_idx" ON "importaciones_inventario"("creado_en");

-- CreateIndex
CREATE UNIQUE INDEX "componentes_clave_importacion_key" ON "componentes"("clave_importacion");

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_laboratorio_id_fkey" FOREIGN KEY ("laboratorio_id") REFERENCES "laboratorios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posiciones" ADD CONSTRAINT "posiciones_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ubicaciones_estaciones" ADD CONSTRAINT "ubicaciones_estaciones_estacion_id_fkey" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ubicaciones_estaciones" ADD CONSTRAINT "ubicaciones_estaciones_posicion_id_fkey" FOREIGN KEY ("posicion_id") REFERENCES "posiciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ubicaciones_estaciones" ADD CONSTRAINT "ubicaciones_estaciones_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_uso" ADD CONSTRAINT "sesiones_uso_posicion_id_fkey" FOREIGN KEY ("posicion_id") REFERENCES "posiciones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_uso" ADD CONSTRAINT "sesiones_uso_responsable_id_fkey" FOREIGN KEY ("responsable_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_componente_id_fkey" FOREIGN KEY ("componente_id") REFERENCES "componentes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mobiliario" ADD CONSTRAINT "mobiliario_laboratorio_id_fkey" FOREIGN KEY ("laboratorio_id") REFERENCES "laboratorios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "importaciones_inventario" ADD CONSTRAINT "importaciones_inventario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ============ Integridad ============
-- Una posición solo puede tener una computadora y una computadora solo una posición (vigentes).
CREATE UNIQUE INDEX "ubicacion_activa_por_posicion" ON "ubicaciones_estaciones" ("posicion_id") WHERE "hasta" IS NULL;
CREATE UNIQUE INDEX "ubicacion_activa_por_estacion" ON "ubicaciones_estaciones" ("estacion_id") WHERE "hasta" IS NULL;
ALTER TABLE "ubicaciones_estaciones" ADD CONSTRAINT "ubicaciones_fechas" CHECK ("hasta" IS NULL OR "hasta" >= "desde");
ALTER TABLE "areas" ADD CONSTRAINT "areas_codigo_normalizado" CHECK ("codigo" = upper(btrim("codigo")) AND length("codigo") > 0);
ALTER TABLE "posiciones" ADD CONSTRAINT "posiciones_codigo_no_vacio" CHECK (length(btrim("codigo")) > 0);
ALTER TABLE "mobiliario" ADD CONSTRAINT "mobiliario_patrimonial_normalizado"
  CHECK ("codigo_patrimonial" IS NULL OR "codigo_patrimonial" = upper(btrim("codigo_patrimonial")));
ALTER TABLE "importaciones_inventario" ADD CONSTRAINT "importaciones_sha256" CHECK ("archivo_sha256" ~ '^[0-9a-f]{64}$');
-- El componente afectado de una incidencia debe estar (o haber estado) en esa estación: lo valida el servidor.

-- ============ Funciones y triggers ============
-- Serializa las operaciones sobre una misma computadora (reubicar / iniciar uso).
CREATE FUNCTION lc.bloquear_estacion(estacion uuid) RETURNS void
  LANGUAGE sql
  AS $$ SELECT pg_advisory_xact_lock(hashtextextended('estacion:' || estacion::text, 0)) $$;

-- Reglas de una nueva ubicación: posición activa, área de la misma categoría que el equipo,
-- equipo del laboratorio (no externo ni dado de baja) y sin sesiones de uso abiertas.
CREATE FUNCTION lc.validar_ubicacion() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
DECLARE
  cat_area "CategoriaEquipo";
  activa boolean;
  est record;
BEGIN
  IF NEW."hasta" IS NOT NULL THEN
    RETURN NEW;
  END IF;
  PERFORM lc.bloquear_estacion(NEW."estacion_id");
  SELECT a."categoria", p."activa" INTO cat_area, activa
    FROM public."posiciones" p JOIN public."areas" a ON a."id" = p."area_id" WHERE p."id" = NEW."posicion_id";
  SELECT e."categoria", e."es_externa", e."estado" INTO est FROM public."estaciones" e WHERE e."id" = NEW."estacion_id";
  IF NOT coalesce(activa, false) THEN
    RAISE EXCEPTION 'POSICION_INACTIVA: la posición no está disponible' USING ERRCODE = 'check_violation';
  END IF;
  IF est."es_externa" OR est."estado" = 'BAJA' THEN
    RAISE EXCEPTION 'EQUIPO_NO_UBICABLE: equipo externo o dado de baja' USING ERRCODE = 'check_violation';
  END IF;
  IF est."categoria" <> cat_area THEN
    RAISE EXCEPTION 'ZONA_NO_PERMITIDA: el área no admite equipos de esta categoría' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT lc.es_mantenimiento() AND EXISTS (
    SELECT 1 FROM public."sesiones_uso" su WHERE su."estacion_id" = NEW."estacion_id" AND su."fin_en" IS NULL
  ) THEN
    RAISE EXCEPTION 'EQUIPO_EN_USO: no se reubica un equipo con una sesión de uso abierta' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ubicaciones_validar BEFORE INSERT ON "ubicaciones_estaciones"
  FOR EACH ROW EXECUTE FUNCTION lc.validar_ubicacion();

-- Docente presente en el laboratorio (el primero que registró su entrada y sigue dentro).
CREATE FUNCTION lc.docente_presente() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, pg_temp
  AS $$ SELECT sl."usuario_id" FROM public."sesiones_laboratorio" sl
          JOIN public."usuarios" u ON u."id" = sl."usuario_id"
        WHERE sl."salida_en" IS NULL AND u."activo" AND u."rol"::text IN ('ADMINISTRADOR', 'INGENIERO')
        ORDER BY sl."entrada_en" ASC LIMIT 1 $$;

-- Al iniciar un uso: la computadora debe estar en el mapa; se guarda su posición de ese
-- momento y, si quien la usa es estudiante, el docente responsable presente.
CREATE FUNCTION lc.completar_inicio_uso() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
DECLARE
  pos uuid;
BEGIN
  PERFORM lc.bloquear_estacion(NEW."estacion_id");
  SELECT ue."posicion_id" INTO pos FROM public."ubicaciones_estaciones" ue
   WHERE ue."estacion_id" = NEW."estacion_id" AND ue."hasta" IS NULL;
  IF pos IS NULL AND NOT lc.es_mantenimiento() THEN
    RAISE EXCEPTION 'ESTACION_SIN_UBICACION: la computadora no está ubicada en el mapa' USING ERRCODE = 'check_violation';
  END IF;
  NEW."posicion_id" := pos;
  IF NEW."responsable_id" IS NULL AND lc.rol_actual() = 'ESTUDIANTE' THEN
    NEW."responsable_id" := lc.docente_presente();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sesiones_uso_completar_inicio BEFORE INSERT ON "sesiones_uso"
  FOR EACH ROW EXECUTE FUNCTION lc.completar_inicio_uso();

-- Permisos de las funciones (mismo patrón que lc.nombres_usuarios).
REVOKE EXECUTE ON FUNCTION lc.bloquear_estacion(uuid), lc.validar_ubicacion(), lc.docente_presente(), lc.completar_inicio_uso() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION lc.bloquear_estacion(uuid), lc.docente_presente() TO labcontrol_app;
GRANT SELECT ("usuario_id", "entrada_en", "salida_en") ON "sesiones_laboratorio" TO labcontrol_rls;
GRANT CREATE ON SCHEMA "lc" TO labcontrol_rls;
ALTER FUNCTION lc.docente_presente() OWNER TO labcontrol_rls;
REVOKE CREATE ON SCHEMA "lc" FROM labcontrol_rls;

-- ============ Permisos de tabla ============
GRANT SELECT, INSERT, UPDATE ON "areas", "posiciones", "ubicaciones_estaciones", "mobiliario" TO labcontrol_app;
GRANT SELECT, INSERT ON "importaciones_inventario" TO labcontrol_app;

-- ============ Row Level Security ============
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['areas','posiciones','ubicaciones_estaciones','mobiliario','importaciones_inventario']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY mantenimiento ON %I FOR ALL TO labcontrol_migrator
                    USING (lc.es_mantenimiento()) WITH CHECK (lc.es_mantenimiento())', t);
  END LOOP;
END $$;

-- Plano y ubicaciones: lectura para todo usuario autenticado (el mapa); cambios solo del administrador.
CREATE POLICY areas_select ON "areas" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY areas_admin ON "areas" FOR ALL TO labcontrol_app USING (lc.es_admin()) WITH CHECK (lc.es_admin());
CREATE POLICY posiciones_select ON "posiciones" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY posiciones_admin ON "posiciones" FOR ALL TO labcontrol_app USING (lc.es_admin()) WITH CHECK (lc.es_admin());
CREATE POLICY ubicaciones_select ON "ubicaciones_estaciones" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY ubicaciones_admin ON "ubicaciones_estaciones" FOR ALL TO labcontrol_app USING (lc.es_admin()) WITH CHECK (lc.es_admin());

-- Mobiliario: lectura del personal; gestión administrativa.
CREATE POLICY mobiliario_select ON "mobiliario" FOR SELECT TO labcontrol_app USING (lc.es_personal());
CREATE POLICY mobiliario_admin ON "mobiliario" FOR ALL TO labcontrol_app USING (lc.es_admin()) WITH CHECK (lc.es_admin());

-- Importaciones: solo el administrador.
CREATE POLICY importaciones_admin ON "importaciones_inventario" FOR ALL TO labcontrol_app USING (lc.es_admin()) WITH CHECK (lc.es_admin());

-- Matriz §4: el personal (ADMINISTRADOR e INGENIERO) gestiona incidencias y registra mantenimientos.
DROP POLICY incidencias_update ON "incidencias";
CREATE POLICY incidencias_update ON "incidencias" FOR UPDATE TO labcontrol_app
  USING (lc.es_personal()) WITH CHECK (lc.es_personal());
CREATE POLICY mantenimientos_personal_insert ON "mantenimientos" FOR INSERT TO labcontrol_app
  WITH CHECK (lc.es_personal() AND "realizado_por_id" = lc.usuario_actual());

-- ============ Plano inicial (conserva el plano provisional existente) ============
-- Posiciones 01–12 en la pared derecha, 13–19 en la pared interior izquierda, 20 en la pared
-- superior y un área independiente de prácticas (P1–P4). Las computadoras ya registradas
-- conservan su lugar actual; las demás quedan "sin ubicación asignada".
SELECT set_config('lc.contexto', 'mantenimiento', false);

INSERT INTO "areas" ("id", "laboratorio_id", "codigo", "nombre", "categoria", "orden")
SELECT gen_random_uuid(), l."id", 'ESTACIONES', 'Estaciones del laboratorio', 'LABORATORIO'::"CategoriaEquipo", 1 FROM "laboratorios" l
UNION ALL
SELECT gen_random_uuid(), l."id", 'PRACTICAS', 'Equipos de prácticas', 'PRACTICAS'::"CategoriaEquipo", 2 FROM "laboratorios" l;

INSERT INTO "posiciones" ("id", "area_id", "codigo", "pos_x", "pos_y", "orden")
SELECT gen_random_uuid(), a."id", lpad(n::text, 2, '0'),
       CASE WHEN n <= 12 THEN 332 WHEN n <= 19 THEN 206 ELSE 130 END,
       CASE WHEN n <= 12 THEN 40 + (n - 1) * 42 WHEN n <= 19 THEN 262 + (n - 13) * 44 ELSE 40 END,
       n
  FROM "areas" a CROSS JOIN generate_series(1, 20) n WHERE a."codigo" = 'ESTACIONES';

INSERT INTO "posiciones" ("id", "area_id", "codigo", "pos_x", "pos_y", "orden")
SELECT gen_random_uuid(), a."id", 'P' || n, 30 + (n - 1) * 52, 168, n
  FROM "areas" a CROSS JOIN generate_series(1, 4) n WHERE a."codigo" = 'PRACTICAS';

INSERT INTO "ubicaciones_estaciones" ("id", "estacion_id", "posicion_id", "movimiento", "motivo")
SELECT gen_random_uuid(), e."id", p."id", 'ASIGNACION', 'Migración del plano provisional'
  FROM "estaciones" e
  JOIN "areas" a ON a."laboratorio_id" = e."laboratorio_id" AND a."codigo" = 'ESTACIONES'
  JOIN "posiciones" p ON p."area_id" = a."id" AND p."pos_x" = e."pos_x" AND p."pos_y" = e."pos_y"
 WHERE NOT e."es_externa" AND e."estado" <> 'BAJA';

SELECT set_config('lc.contexto', '', false);

COMMENT ON COLUMN "estaciones"."pos_x" IS 'Obsoleto desde el mapa dinámico: la posición vive en ubicaciones_estaciones.';
COMMENT ON COLUMN "estaciones"."pos_y" IS 'Obsoleto desde el mapa dinámico: la posición vive en ubicaciones_estaciones.';
