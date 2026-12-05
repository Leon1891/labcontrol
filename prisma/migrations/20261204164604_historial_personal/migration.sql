-- ACC-08 (#24): el personal consulta el historial completo (matriz §4, docs/CONTRATOS.md:
-- "Historial completo y reportes: ADMINISTRADOR e INGENIERO (lectura); ESTUDIANTE solo el propio").
-- sesiones_uso ya es legible por el personal desde ACC-05; aquí se agregan las entradas y salidas.
DROP POLICY sesiones_lab_select ON "sesiones_laboratorio";
CREATE POLICY sesiones_lab_select ON "sesiones_laboratorio" FOR SELECT TO labcontrol_app
  USING (lc.es_personal() OR ("usuario_id" = lc.usuario_actual() AND lc.es_usuario()));