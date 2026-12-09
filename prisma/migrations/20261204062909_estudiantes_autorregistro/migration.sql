-- ACC-03 (#19): los estudiantes se registran solos la primera vez que solicitan su código
-- desde el flujo QR. Solo el servidor (contexto 'sistema') puede crearlos, y solo con rol
-- ESTUDIANTE: nunca puede crear personal (ADMINISTRADOR o INGENIERO) por esta vía.
CREATE POLICY usuarios_insert_estudiante ON "usuarios" FOR INSERT TO labcontrol_app
  WITH CHECK (lc.es_sistema() AND "rol"::text = 'ESTUDIANTE');