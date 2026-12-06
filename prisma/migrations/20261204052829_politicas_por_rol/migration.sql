-- ACC-01 (#17), parte B: matriz de permisos por rol en RLS (docs/CONTRATOS.md §4).
-- El ESTUDIANTE ve el mapa (estaciones, laboratorios, ocupaciones activas e incidencias)
-- y registra su propio uso, pero NO consulta el inventario detallado.

-- Personal = ADMINISTRADOR o INGENIERO (rol real leído de la tabla usuarios).
CREATE FUNCTION lc.es_personal() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce(lc.rol_actual() IN ('ADMINISTRADOR', 'INGENIERO'), false) $$;
REVOKE EXECUTE ON FUNCTION lc.es_personal() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION lc.es_personal() TO labcontrol_app;

-- Inventario detallado: solo personal (antes: cualquier usuario).
DROP POLICY componentes_select ON "componentes";
CREATE POLICY componentes_select ON "componentes" FOR SELECT TO labcontrol_app USING (lc.es_personal());

DROP POLICY asignaciones_select ON "asignaciones_componentes";
CREATE POLICY asignaciones_select ON "asignaciones_componentes" FOR SELECT TO labcontrol_app USING (lc.es_personal());

DROP POLICY capturas_select ON "capturas_hardware";
CREATE POLICY capturas_select ON "capturas_hardware" FOR SELECT TO labcontrol_app USING (lc.es_personal());

DROP POLICY mantenimientos_select ON "mantenimientos";
CREATE POLICY mantenimientos_select ON "mantenimientos" FOR SELECT TO labcontrol_app USING (lc.es_personal());
