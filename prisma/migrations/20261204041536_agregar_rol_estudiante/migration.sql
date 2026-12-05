-- ACC-01 (#17): rol ESTUDIANTE y dominio del correo según el rol.
-- AlterEnum
ALTER TYPE "Rol" ADD VALUE 'ESTUDIANTE';

-- El dominio institucional depende del rol:
--   ADMINISTRADOR e INGENIERO → correo docente   (@unah.edu.hn)
--   ESTUDIANTE                → correo estudiantil (@unah.hn)
-- Se compara "rol"::text porque PostgreSQL no permite usar un valor de enum nuevo
-- en la misma transacción que lo agrega.
-- Los dominios definitivos no están confirmados; ACC-02 los vuelve configurables en
-- la aplicación y, si cambian, se actualiza esta restricción con una nueva migración.
ALTER TABLE "usuarios" DROP CONSTRAINT "usuarios_correo_docente_unah";
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_correo_segun_rol" CHECK (
  "correo" = lower(btrim("correo")) AND (
    ("rol"::text IN ('ADMINISTRADOR', 'INGENIERO') AND "correo" ~ '^[a-z0-9._%+-]+@unah\.edu\.hn$')
    OR ("rol"::text = 'ESTUDIANTE' AND "correo" ~ '^[a-z0-9._%+-]+@unah\.hn$')
  )
);
