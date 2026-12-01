#!/bin/sh
# Crea los roles de LabControl separando responsabilidades:
#  - labcontrol_migrator: propietario del esquema; ejecuta migraciones. No es superusuario.
#  - labcontrol_app: usuario de ejecución de la aplicación. Sin DDL, sin BYPASSRLS.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  CREATE ROLE labcontrol_migrator LOGIN NOSUPERUSER NOBYPASSRLS CREATEDB NOCREATEROLE
    PASSWORD '${LC_MIGRATOR_PASSWORD}';
  CREATE ROLE labcontrol_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT
    PASSWORD '${LC_APP_PASSWORD}';
  -- Rol sin inicio de sesión, propietario únicamente de la función que deriva
  -- el rol del usuario desde la tabla usuarios (evita recursión de políticas).
  CREATE ROLE labcontrol_rls NOLOGIN NOSUPERUSER BYPASSRLS NOINHERIT;
  GRANT labcontrol_rls TO labcontrol_migrator WITH INHERIT FALSE, SET TRUE;

  ALTER DATABASE ${POSTGRES_DB} OWNER TO labcontrol_migrator;
  ALTER DATABASE ${POSTGRES_DB} SET timezone TO 'UTC';

  REVOKE ALL ON SCHEMA public FROM PUBLIC;
  ALTER SCHEMA public OWNER TO labcontrol_migrator;
  GRANT USAGE ON SCHEMA public TO labcontrol_app;
EOSQL
