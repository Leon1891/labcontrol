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

## Restauración

1. Detener la aplicación: `sudo systemctl stop labcontrol`.
2. Restaurar sobre una base **nueva** y comprobarla antes de reemplazar:

```bash
sudo -u postgres createdb -O labcontrol_migrator labcontrol_restaurada
sudo -u postgres pg_restore -d labcontrol_restaurada --no-owner --role=labcontrol_migrator /var/backups/labcontrol/<archivo>.dump
```

3. Verificar los recuentos (`SELECT count(*) FROM estaciones;` …) y ejecutar `npm run test:rls` apuntando a la base restaurada.
4. Intercambiar los nombres de las bases (`ALTER DATABASE … RENAME TO …`) o ajustar `DATABASE_URL`, y luego `sudo systemctl start labcontrol`.
5. Registrar el incidente: fecha, causa y respaldo utilizado.

Las políticas RLS, las funciones y los permisos están incluidos en el volcado. Los **roles** son globales del servidor: si el servidor es nuevo, se crean antes según `DESPLIEGUE_VPS.md` §3.
