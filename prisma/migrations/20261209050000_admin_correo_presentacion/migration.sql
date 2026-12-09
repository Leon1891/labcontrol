-- Modo presentación: permite UNA cuenta de ADMINISTRADOR con un correo no institucional
-- (p. ej. el correo personal de quien presenta el proyecto), marcada explícitamente.
-- Solo el contexto de mantenimiento (scripts/registrar-administrador.ts) puede activar la
-- marca; la aplicación no puede. Se retira con: npm run admin:registrar -- --retirar-presentacion

ALTER TABLE "usuarios" ADD COLUMN "correo_presentacion" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "usuarios" DROP CONSTRAINT "usuarios_correo_segun_rol";
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_correo_segun_rol" CHECK (
  "correo" = lower(btrim("correo")) AND (
    ("rol"::text IN ('ADMINISTRADOR', 'INGENIERO') AND NOT "correo_presentacion" AND "correo" ~ '^[a-z0-9._%+-]+@unah\.edu\.hn$')
    OR ("rol"::text = 'ESTUDIANTE' AND NOT "correo_presentacion" AND "correo" ~ '^[a-z0-9._%+-]+@unah\.hn$')
    OR ("rol"::text = 'ADMINISTRADOR' AND "correo_presentacion" AND "correo" ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$')
  )
);

-- Como máximo una cuenta de presentación.
CREATE UNIQUE INDEX "usuarios_una_cuenta_presentacion" ON "usuarios" ("correo_presentacion") WHERE "correo_presentacion";

CREATE OR REPLACE FUNCTION lc.usuario_correo_presentacion() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.correo_presentacion)
     OR (TG_OP = 'UPDATE' AND (NEW.correo_presentacion IS DISTINCT FROM OLD.correo_presentacion
                               OR (NEW.correo_presentacion AND (NEW.correo IS DISTINCT FROM OLD.correo
                                                                OR NEW.rol IS DISTINCT FROM OLD.rol)))) THEN
    IF coalesce(current_setting('lc.contexto', true), '') <> 'mantenimiento' THEN
      RAISE EXCEPTION 'La cuenta de presentación solo se gestiona con scripts/registrar-administrador.ts'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "usuarios_correo_presentacion"
  BEFORE INSERT OR UPDATE ON "usuarios"
  FOR EACH ROW EXECUTE FUNCTION lc.usuario_correo_presentacion();
