-- Integridad del historial de uso: una vez iniciado, el uso conserva para siempre la
-- computadora, la persona, la hora de inicio, la posición de ese momento y el docente
-- responsable. Solo pueden cambiar el cierre (fin, quién cerró, motivo) y las observaciones.
-- Mantenimiento (migraciones/limpiezas autorizadas) queda exento.
CREATE FUNCTION lc.proteger_uso() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  IF lc.es_mantenimiento() THEN
    RETURN NEW;
  END IF;
  IF NEW."estacion_id" IS DISTINCT FROM OLD."estacion_id"
     OR NEW."usuario_id" IS DISTINCT FROM OLD."usuario_id"
     OR NEW."sesion_laboratorio_id" IS DISTINCT FROM OLD."sesion_laboratorio_id"
     OR NEW."inicio_en" IS DISTINCT FROM OLD."inicio_en"
     OR NEW."posicion_id" IS DISTINCT FROM OLD."posicion_id"
     OR NEW."responsable_id" IS DISTINCT FROM OLD."responsable_id" THEN
    RAISE EXCEPTION 'USO_INMUTABLE: los datos de inicio de un uso no se modifican' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD."fin_en" IS NOT NULL AND NEW."fin_en" IS DISTINCT FROM OLD."fin_en" THEN
    RAISE EXCEPTION 'USO_INMUTABLE: un uso cerrado no se reabre ni cambia su hora de fin' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sesiones_uso_proteger BEFORE UPDATE ON "sesiones_uso"
  FOR EACH ROW EXECUTE FUNCTION lc.proteger_uso();
