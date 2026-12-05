-- This is an empty migration.-- ACC-06 (#22): cierre de sesiones de uso abandonadas.
-- Se ejecuta de forma "perezosa" (al consultar el mapa), sin tareas programadas externas.

-- El servidor (contexto 'sistema') puede leer y cerrar automáticamente usos y entradas abiertos.
CREATE POLICY sesiones_uso_sistema_select ON "sesiones_uso" FOR SELECT TO labcontrol_app
  USING (lc.es_sistema());
CREATE POLICY sesiones_uso_sistema_cierre ON "sesiones_uso" FOR UPDATE TO labcontrol_app
  USING (lc.es_sistema() AND "fin_en" IS NULL)
  WITH CHECK (lc.es_sistema() AND "cerrada_por" = 'AUTOMATICO');
CREATE POLICY sesiones_lab_sistema_select ON "sesiones_laboratorio" FOR SELECT TO labcontrol_app
  USING (lc.es_sistema());
CREATE POLICY sesiones_lab_sistema_cierre ON "sesiones_laboratorio" FOR UPDATE TO labcontrol_app
  USING (lc.es_sistema() AND "salida_en" IS NULL)
  WITH CHECK (lc.es_sistema());

-- Cierra los usos abiertos hace más de `horas` horas. La hora de cierre es inicio + horas
-- (no "ahora"), para que la duración registrada no crezca por el abandono.
-- También cierra las entradas al laboratorio abandonadas que ya no tienen usos abiertos.
-- Devuelve cuántos usos cerró.
CREATE FUNCTION lc.cerrar_usos_abandonados(horas integer) RETURNS integer
  LANGUAGE plpgsql
  AS $$
DECLARE
  n integer;
BEGIN
  IF NOT lc.es_sistema() THEN
    RAISE EXCEPTION 'Solo el sistema cierra usos abandonados' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public."sesiones_uso"
     SET "fin_en" = "inicio_en" + make_interval(hours => horas), "cerrada_por" = 'AUTOMATICO'
   WHERE "fin_en" IS NULL AND "inicio_en" < now() - make_interval(hours => horas);
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public."sesiones_laboratorio" sl
     SET "salida_en" = GREATEST(sl."entrada_en" + make_interval(hours => horas),
                                coalesce((SELECT max(su."fin_en") FROM public."sesiones_uso" su WHERE su."sesion_laboratorio_id" = sl."id"),
                                         sl."entrada_en" + make_interval(hours => horas)))
   WHERE sl."salida_en" IS NULL
     AND sl."entrada_en" < now() - make_interval(hours => horas)
     AND NOT EXISTS (SELECT 1 FROM public."sesiones_uso" su WHERE su."sesion_laboratorio_id" = sl."id" AND su."fin_en" IS NULL);
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION lc.cerrar_usos_abandonados(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION lc.cerrar_usos_abandonados(integer) TO labcontrol_app;