-- LabControl — restricciones adicionales, permisos y Row Level Security.
-- Modelo:
--   * labcontrol_migrator: propietario de las tablas. Sujeto a RLS (FORCE). Solo puede
--     operar datos declarando explícitamente el contexto 'mantenimiento' (seed).
--   * labcontrol_app: rol de ejecución. Sin DDL, sin BYPASSRLS, sin acceso a _prisma_migrations.
--   * labcontrol_rls: NOLOGIN; solo es dueño de lc.rol_actual() para leer el rol real del usuario.
-- El servidor establece el contexto con set_config(..., true) dentro de cada transacción,
-- por lo que se descarta al finalizarla y no se transfiere entre conexiones del pool.

-- ============ Restricciones de integridad ============
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_correo_docente_unah"
  CHECK ("correo" = lower(btrim("correo")) AND "correo" ~ '^[a-z0-9._%+-]+@unah\.edu\.hn$');
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_nombre_no_vacio" CHECK (length(btrim("nombre")) > 0);

ALTER TABLE "estaciones" ADD CONSTRAINT "estaciones_codigo_normalizado"
  CHECK ("codigo" = upper(btrim("codigo")) AND length("codigo") > 0);
ALTER TABLE "estaciones" ADD CONSTRAINT "estaciones_patrimonial_normalizado"
  CHECK ("codigo_patrimonial" IS NULL OR "codigo_patrimonial" = upper(btrim("codigo_patrimonial")));
ALTER TABLE "estaciones" ADD CONSTRAINT "estaciones_numero_caja_positivo"
  CHECK ("numero_caja" IS NULL OR "numero_caja" > 0);
ALTER TABLE "componentes" ADD CONSTRAINT "componentes_patrimonial_normalizado"
  CHECK ("codigo_patrimonial" IS NULL OR "codigo_patrimonial" = upper(btrim("codigo_patrimonial")));

ALTER TABLE "codigos_otp" ADD CONSTRAINT "codigos_otp_intentos" CHECK ("intentos" BETWEEN 0 AND 5);
ALTER TABLE "sesiones_uso" ADD CONSTRAINT "sesiones_uso_fechas" CHECK ("fin_en" IS NULL OR "fin_en" >= "inicio_en");
ALTER TABLE "sesiones_laboratorio" ADD CONSTRAINT "sesiones_lab_fechas" CHECK ("salida_en" IS NULL OR "salida_en" >= "entrada_en");
ALTER TABLE "capturas_hardware" ADD CONSTRAINT "capturas_origen" CHECK ("origen" IN ('SCRIPT', 'IMPORTACION'));

-- Un componente solo puede estar asignado a una estación a la vez.
CREATE UNIQUE INDEX "asignacion_activa_por_componente"
  ON "asignaciones_componentes" ("componente_id") WHERE "retirado_en" IS NULL;
-- Prevención de ocupaciones simultáneas de una estación.
CREATE UNIQUE INDEX "uso_activo_por_estacion"
  ON "sesiones_uso" ("estacion_id") WHERE "fin_en" IS NULL;
-- Un usuario solo puede tener una entrada abierta en el laboratorio.
CREATE UNIQUE INDEX "entrada_abierta_por_usuario"
  ON "sesiones_laboratorio" ("usuario_id") WHERE "salida_en" IS NULL;

-- ============ Funciones de contexto ============
CREATE SCHEMA "lc";
REVOKE ALL ON SCHEMA "lc" FROM PUBLIC;

CREATE FUNCTION lc.usuario_actual() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('lc.usuario_id', true), '')::uuid $$;

CREATE FUNCTION lc.es_sistema() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce(current_setting('lc.contexto', true), '') = 'sistema' $$;

CREATE FUNCTION lc.es_mantenimiento() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce(current_setting('lc.contexto', true), '') = 'mantenimiento' $$;

-- Rol real del usuario, leído de la base de datos (nunca del cliente).
-- Devuelve NULL si el usuario no existe o su acceso fue revocado.
CREATE FUNCTION lc.rol_actual() RETURNS text
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, pg_temp
  AS $$ SELECT u."rol"::text FROM public."usuarios" u
        WHERE u."id" = lc.usuario_actual() AND u."activo" $$;

CREATE FUNCTION lc.es_admin() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce(lc.rol_actual() = 'ADMINISTRADOR', false) $$;

CREATE FUNCTION lc.es_usuario() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT lc.rol_actual() IS NOT NULL $$;

GRANT USAGE ON SCHEMA "lc" TO labcontrol_rls;
GRANT SELECT ("id", "rol", "activo") ON "usuarios" TO labcontrol_rls;
GRANT EXECUTE ON FUNCTION lc.usuario_actual() TO labcontrol_rls;
-- Cambiar el propietario exige CREATE temporal en el esquema; se retira inmediatamente.
GRANT CREATE ON SCHEMA "lc" TO labcontrol_rls;
ALTER FUNCTION lc.rol_actual() OWNER TO labcontrol_rls;
REVOKE CREATE ON SCHEMA "lc" FROM labcontrol_rls;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA "lc" FROM PUBLIC;
GRANT USAGE ON SCHEMA "lc" TO labcontrol_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA "lc" TO labcontrol_app;
GRANT EXECUTE ON FUNCTION lc.usuario_actual() TO labcontrol_rls;

-- ============ Permisos de tabla (mínimo privilegio) ============
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON
  "usuarios", "sesiones_auth", "codigos_otp", "laboratorios", "estaciones", "componentes",
  "asignaciones_componentes", "tokens_captura", "sesiones_laboratorio", "sesiones_uso",
  "incidencias", "mantenimientos"
  TO labcontrol_app;
GRANT DELETE ON "componentes", "estaciones" TO labcontrol_app;
GRANT SELECT, INSERT ON "capturas_hardware", "auditoria" TO labcontrol_app;
GRANT USAGE ON SEQUENCE "auditoria_id_seq" TO labcontrol_app;
-- _prisma_migrations: sin permisos para la aplicación.

-- ============ Row Level Security ============
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['usuarios','sesiones_auth','codigos_otp','laboratorios','estaciones',
    'componentes','asignaciones_componentes','capturas_hardware','tokens_captura',
    'sesiones_laboratorio','sesiones_uso','incidencias','mantenimientos','auditoria']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    -- El propietario solo opera datos si declara el contexto de mantenimiento (seed).
    EXECUTE format('CREATE POLICY mantenimiento ON %I FOR ALL TO labcontrol_migrator
                    USING (lc.es_mantenimiento()) WITH CHECK (lc.es_mantenimiento())', t);
  END LOOP;
END $$;

-- usuarios
CREATE POLICY usuarios_select ON "usuarios" FOR SELECT TO labcontrol_app
  USING (lc.es_admin() OR "id" = lc.usuario_actual() OR lc.es_sistema());
CREATE POLICY usuarios_insert ON "usuarios" FOR INSERT TO labcontrol_app WITH CHECK (lc.es_admin());
CREATE POLICY usuarios_update ON "usuarios" FOR UPDATE TO labcontrol_app
  USING (lc.es_admin()) WITH CHECK (lc.es_admin());

-- sesiones_auth
CREATE POLICY sesiones_auth_select ON "sesiones_auth" FOR SELECT TO labcontrol_app
  USING (lc.es_sistema() OR lc.es_admin() OR "usuario_id" = lc.usuario_actual());
CREATE POLICY sesiones_auth_insert ON "sesiones_auth" FOR INSERT TO labcontrol_app
  WITH CHECK (lc.es_sistema());
CREATE POLICY sesiones_auth_update ON "sesiones_auth" FOR UPDATE TO labcontrol_app
  USING (lc.es_sistema() OR lc.es_admin() OR "usuario_id" = lc.usuario_actual())
  WITH CHECK (lc.es_sistema() OR lc.es_admin() OR "usuario_id" = lc.usuario_actual());

-- codigos_otp: solo el flujo de autenticación del servidor
CREATE POLICY codigos_otp_sistema ON "codigos_otp" FOR ALL TO labcontrol_app
  USING (lc.es_sistema()) WITH CHECK (lc.es_sistema());

-- Catálogos de inventario: lectura para usuarios autorizados, escritura administrativa
CREATE POLICY laboratorios_select ON "laboratorios" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY laboratorios_admin ON "laboratorios" FOR ALL TO labcontrol_app
  USING (lc.es_admin()) WITH CHECK (lc.es_admin());

CREATE POLICY estaciones_select ON "estaciones" FOR SELECT TO labcontrol_app
  USING (lc.es_usuario() OR lc.es_sistema());
CREATE POLICY estaciones_admin ON "estaciones" FOR ALL TO labcontrol_app
  USING (lc.es_admin()) WITH CHECK (lc.es_admin());

CREATE POLICY componentes_select ON "componentes" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY componentes_admin ON "componentes" FOR ALL TO labcontrol_app
  USING (lc.es_admin()) WITH CHECK (lc.es_admin());

CREATE POLICY asignaciones_select ON "asignaciones_componentes" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY asignaciones_admin ON "asignaciones_componentes" FOR ALL TO labcontrol_app
  USING (lc.es_admin()) WITH CHECK (lc.es_admin());

-- capturas_hardware: inmutables
CREATE POLICY capturas_select ON "capturas_hardware" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY capturas_insert ON "capturas_hardware" FOR INSERT TO labcontrol_app
  WITH CHECK (lc.es_admin() OR lc.es_sistema());

-- tokens_captura
CREATE POLICY tokens_admin ON "tokens_captura" FOR ALL TO labcontrol_app
  USING (lc.es_admin()) WITH CHECK (lc.es_admin() AND "creado_por_id" = lc.usuario_actual());
CREATE POLICY tokens_sistema_select ON "tokens_captura" FOR SELECT TO labcontrol_app USING (lc.es_sistema());
CREATE POLICY tokens_sistema_update ON "tokens_captura" FOR UPDATE TO labcontrol_app
  USING (lc.es_sistema()) WITH CHECK (lc.es_sistema());

-- sesiones_laboratorio: cada ingeniero ve y registra solo las suyas
CREATE POLICY sesiones_lab_select ON "sesiones_laboratorio" FOR SELECT TO labcontrol_app
  USING (lc.es_admin() OR ("usuario_id" = lc.usuario_actual() AND lc.es_usuario()));
CREATE POLICY sesiones_lab_insert ON "sesiones_laboratorio" FOR INSERT TO labcontrol_app
  WITH CHECK ("usuario_id" = lc.usuario_actual() AND lc.es_usuario());
CREATE POLICY sesiones_lab_update ON "sesiones_laboratorio" FOR UPDATE TO labcontrol_app
  USING (lc.es_admin() OR ("usuario_id" = lc.usuario_actual() AND lc.es_usuario()))
  WITH CHECK (lc.es_admin() OR ("usuario_id" = lc.usuario_actual() AND lc.es_usuario()));

-- sesiones_uso: ocupaciones activas visibles para el mapa; historial ajeno solo para admin
CREATE POLICY sesiones_uso_select ON "sesiones_uso" FOR SELECT TO labcontrol_app
  USING (lc.es_admin() OR (lc.es_usuario() AND ("usuario_id" = lc.usuario_actual() OR "fin_en" IS NULL)));
CREATE POLICY sesiones_uso_insert ON "sesiones_uso" FOR INSERT TO labcontrol_app
  WITH CHECK ("usuario_id" = lc.usuario_actual() AND lc.es_usuario() AND EXISTS (
    SELECT 1 FROM "sesiones_laboratorio" sl
    WHERE sl."id" = "sesion_laboratorio_id" AND sl."usuario_id" = lc.usuario_actual() AND sl."salida_en" IS NULL));
CREATE POLICY sesiones_uso_update ON "sesiones_uso" FOR UPDATE TO labcontrol_app
  USING (lc.es_admin() OR ("usuario_id" = lc.usuario_actual() AND lc.es_usuario()))
  WITH CHECK (lc.es_admin() OR ("usuario_id" = lc.usuario_actual() AND lc.es_usuario()));

-- incidencias: cualquier usuario reporta a su nombre; la gestión es administrativa
CREATE POLICY incidencias_select ON "incidencias" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY incidencias_insert ON "incidencias" FOR INSERT TO labcontrol_app
  WITH CHECK ("reportada_por_id" = lc.usuario_actual() AND lc.es_usuario());
CREATE POLICY incidencias_update ON "incidencias" FOR UPDATE TO labcontrol_app
  USING (lc.es_admin()) WITH CHECK (lc.es_admin());

-- mantenimientos
CREATE POLICY mantenimientos_select ON "mantenimientos" FOR SELECT TO labcontrol_app USING (lc.es_usuario());
CREATE POLICY mantenimientos_admin ON "mantenimientos" FOR ALL TO labcontrol_app
  USING (lc.es_admin()) WITH CHECK (lc.es_admin());

-- auditoria: solo inserción; lectura administrativa
CREATE POLICY auditoria_select ON "auditoria" FOR SELECT TO labcontrol_app USING (lc.es_admin());
CREATE POLICY auditoria_insert ON "auditoria" FOR INSERT TO labcontrol_app
  WITH CHECK (lc.es_sistema() OR (lc.es_usuario() AND "usuario_id" = lc.usuario_actual()));
