-- ACC-05 (#21): control de utilización por rol y supervisión docente.

-- CreateEnum
CREATE TYPE "CierreUso" AS ENUM ('USUARIO', 'SALIDA', 'ADMIN', 'AUTOMATICO');

-- AlterTable
ALTER TABLE "sesiones_uso" ADD COLUMN     "cerrada_por" "CierreUso",
ADD COLUMN     "motivo_cierre" VARCHAR(300);

-- Usos ya cerrados antes de este cambio: se consideran liberados por su usuario.
SELECT set_config('lc.contexto', 'mantenimiento', false);
UPDATE "sesiones_uso" SET "cerrada_por" = 'USUARIO' WHERE "fin_en" IS NOT NULL AND "cerrada_por" IS NULL;
SELECT set_config('lc.contexto', '', false);

-- Todo uso cerrado indica cómo se cerró; el cierre por el personal exige un motivo.
ALTER TABLE "sesiones_uso" ADD CONSTRAINT "sesiones_uso_cierre" CHECK (("fin_en" IS NULL) = ("cerrada_por" IS NULL));
ALTER TABLE "sesiones_uso" ADD CONSTRAINT "sesiones_uso_motivo_admin"
  CHECK ("cerrada_por" IS DISTINCT FROM 'ADMIN' OR length(btrim(coalesce("motivo_cierre", ''))) >= 3);

-- Hora del servidor y una sola estación a la vez para el ESTUDIANTE (defensa en la base de datos).
-- El candado por usuario serializa dos solicitudes simultáneas del mismo estudiante.
CREATE FUNCTION lc.validar_inicio_uso() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  IF NOT lc.es_mantenimiento() THEN
    NEW."inicio_en" := now();
  END IF;
  IF lc.rol_actual() = 'ESTUDIANTE' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('uso_estudiante:' || NEW."usuario_id"::text, 0));
    IF EXISTS (SELECT 1 FROM public."sesiones_uso" WHERE "usuario_id" = NEW."usuario_id" AND "fin_en" IS NULL) THEN
      RAISE EXCEPTION 'ESTUDIANTE_UNA_ESTACION: un estudiante solo puede usar una estación a la vez'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sesiones_uso_validar_inicio BEFORE INSERT ON "sesiones_uso"
  FOR EACH ROW EXECUTE FUNCTION lc.validar_inicio_uso();

-- El personal supervisa y lee el historial de uso completo (matriz §4: "Historial completo:
-- INGENIERO lectura"). Además, PostgreSQL exige que la fila modificada siga siendo legible
-- por quien la modifica: sin esto, un ingeniero no podría cerrar el uso de otra persona.
DROP POLICY sesiones_uso_select ON "sesiones_uso";
CREATE POLICY sesiones_uso_select ON "sesiones_uso" FOR SELECT TO labcontrol_app
  USING (lc.es_personal() OR (lc.es_usuario() AND ("usuario_id" = lc.usuario_actual() OR "fin_en" IS NULL)));

-- El personal puede cerrar la sesión de uso de otra persona (antes: solo el administrador).
DROP POLICY sesiones_uso_update ON "sesiones_uso";
CREATE POLICY sesiones_uso_update ON "sesiones_uso" FOR UPDATE TO labcontrol_app
  USING (lc.es_personal() OR ("usuario_id" = lc.usuario_actual() AND lc.es_usuario()))
  WITH CHECK (lc.es_personal() OR ("usuario_id" = lc.usuario_actual() AND lc.es_usuario()));

-- Nombres para la supervisión sin abrir la tabla usuarios al ingeniero:
-- devuelve nombre y rol de los ids pedidos, solo si quien consulta es personal.
CREATE FUNCTION lc.nombres_usuarios(ids uuid[]) RETURNS TABLE ("id" uuid, "nombre" text, "rol" text)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, pg_temp
  AS $$ SELECT u."id", u."nombre"::text, u."rol"::text FROM public."usuarios" u
        WHERE u."id" = ANY (ids) AND lc.es_personal() $$;
REVOKE EXECUTE ON FUNCTION lc.nombres_usuarios(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION lc.nombres_usuarios(uuid[]) TO labcontrol_app;
REVOKE EXECUTE ON FUNCTION lc.validar_inicio_uso() FROM PUBLIC;
-- La función se ejecuta como labcontrol_rls (BYPASSRLS), igual que lc.rol_actual().
GRANT SELECT ("nombre") ON "usuarios" TO labcontrol_rls;
GRANT EXECUTE ON FUNCTION lc.es_personal() TO labcontrol_rls;
-- Cambiar el propietario exige CREATE temporal en el esquema; se retira inmediatamente.
GRANT CREATE ON SCHEMA "lc" TO labcontrol_rls;
ALTER FUNCTION lc.nombres_usuarios(uuid[]) OWNER TO labcontrol_rls;
REVOKE CREATE ON SCHEMA "lc" FROM labcontrol_rls;
