# Respaldos y restauración

> Los respaldos contienen datos personales (correos) y el inventario institucional: **nunca** se guardan en el repositorio ni en carpetas sincronizadas públicas. `.gitignore` bloquea `*.sql`, `*.dump` y `*.backup`.

## Estrategia

| Elemento | Decisión |
| --- | --- |
| Herramienta | `pg_dump` en formato *custom* (`-Fc`): comprimido y restaurable por tablas |
| Frecuencia | Diario (cron) y antes de cada actualización o importación |
| Retención | 14 diarios + 8 semanales (domingos) |
| Ubicación | `/var/backups/labcontrol` (permisos 700) **y** una copia fuera del VPS (unidad institucional), según lo que autorice la jefatura |
| Verificación | Restauración de prueba mensual en una base temporal |
| Responsable de los scripts | Colaboradora 1 (Issue COM-06) |

## Respaldo manual

**Producción (VPS):**

```bash
sudo -u postgres pg_dump -Fc -d labcontrol -f /var/backups/labcontrol/labcontrol-$(date +%F-%H%M).dump
```

**Desarrollo (Docker, PowerShell):**

```powershell
docker exec labcontrol-db sh -c 'pg_dump -Fc -U $POSTGRES_USER -d labcontrol' > $HOME\respaldos\labcontrol-local.dump
```

## Respaldo automático (VPS)

`/opt/labcontrol/respaldar-bd.sh`, ejecutado con cron como `postgres`:

```bash
#!/usr/bin/env bash
set -euo pipefail
DIR=/var/backups/labcontrol
mkdir -p "$DIR" && chmod 700 "$DIR"
F="$DIR/labcontrol-$(date +%F-%H%M).dump"
pg_dump -Fc -d labcontrol -f "$F"
pg_restore -l "$F" > /dev/null            # verifica que el archivo sea legible
find "$DIR" -name 'labcontrol-*.dump' -mtime +14 ! -name '*-domingo*' -delete
[ "$(date +%u)" = 7 ] && cp "$F" "${F%.dump}-domingo.dump"
find "$DIR" -name '*-domingo.dump' -mtime +56 -delete
```

```
# crontab -u postgres -e
30 2 * * * /opt/labcontrol/respaldar-bd.sh >> /var/log/labcontrol-respaldo.log 2>&1
```

## Esta computadora (Windows, Docker)

Dos scripts hacen todo el procedimiento local. Los archivos quedan en `datos-privados\respaldos\`, carpeta excluida de Git.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\respaldar-labcontrol.ps1 -Etiqueta antes-de-cambio
```

Genera `labcontrol-<etiqueta>-<fecha>.dump`, lo verifica con `pg_restore --list` y guarda su SHA-256 en `.dump.sha256`.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\restaurar-labcontrol.ps1 -Archivo datos-privados\respaldos\<archivo>.dump
```

Comprueba el SHA-256 y restaura en una base **nueva** (por defecto `labcontrol_prueba_restauracion`), conservando los propietarios. Nunca escribe sobre `labcontrol`. Al final muestra los conteos y el propietario de `lc.rol_actual`.

**Reemplazar la base principal por una restaurada** (solo si es necesario):

1. Detener LabControl con «Detener LabControl» e iniciar solo la base: `docker compose up -d db`.
2. En `psql`, conectado a la base `postgres` como superusuario: `ALTER DATABASE labcontrol RENAME TO labcontrol_anterior_<fecha>;` y después `ALTER DATABASE labcontrol_prueba_restauracion RENAME TO labcontrol;`.
3. Iniciar con «LabControl UNAH». La base anterior queda intacta como respaldo adicional.

Prueba realizada el 8/12/2026: el respaldo `labcontrol-entrega-final-20261208-2221.dump` (155 KB) se restauró en una base aparte con 23 equipos, 188 componentes, 21 sillas y 17 migraciones, igual que el original; la aplicación leyó los mismos datos en ambas.

## Restauración (VPS)

1. Detener la aplicación: `sudo systemctl stop labcontrol`.
2. Restaurar sobre una base **nueva** y comprobarla antes de reemplazar:

```bash
sudo -u postgres createdb -O labcontrol_migrator labcontrol_restaurada
sudo -u postgres pg_restore -d labcontrol_restaurada --exit-on-error /var/backups/labcontrol/<archivo>.dump
```

> **No use `--no-owner`.** Las funciones `SECURITY DEFINER` de RLS (por ejemplo `lc.rol_actual`) deben seguir perteneciendo a `labcontrol_rls`. Con `--no-owner` cambian de propietario y la aplicación deja de ver los datos aunque la restauración «termine bien». Comprobado el 8/12/2026: con `--no-owner` el administrador veía 0 componentes; sin esa opción, los 188.

3. Verificar los recuentos (`SELECT count(*) FROM estaciones;` …), que `lc.rol_actual` pertenezca a `labcontrol_rls` y que la aplicación (rol `labcontrol_app`) lea el inventario.
4. Intercambiar los nombres de las bases (`ALTER DATABASE … RENAME TO …`) o ajustar `DATABASE_URL`, y luego `sudo systemctl start labcontrol`.
5. Registrar el incidente: fecha, causa y respaldo utilizado.

Las políticas RLS, las funciones y los permisos están incluidos en el volcado. Los **roles** son globales del servidor: si el servidor es nuevo, se crean antes según `DESPLIEGUE_VPS.md` §3.
