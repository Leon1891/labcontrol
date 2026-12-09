-- Matriz §4: el personal (ADMINISTRADOR e INGENIERO) cierra las atenciones abiertas de una
-- incidencia al resolverla. Solo puede tocar mantenimientos aún abiertos (fin_en IS NULL);
-- los cerrados quedan inmutables para el ingeniero (el administrador conserva FOR ALL).
CREATE POLICY mantenimientos_personal_cierre ON "mantenimientos" FOR UPDATE TO labcontrol_app
  USING (lc.es_personal() AND "fin_en" IS NULL)
  WITH CHECK (lc.es_personal());
