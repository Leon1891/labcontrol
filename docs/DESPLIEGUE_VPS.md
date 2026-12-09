# Despliegue en el VPS del laboratorio

> **Estado:** preparado, **no ejecutado**. No hay acceso al VPS, dominio institucional, certificado ni SMTP autorizado. Nada se publica en producción sin la autorización del propietario. Este documento no contiene credenciales: todos los valores son marcadores `<...>`.

## 1. Requisitos

| Recurso | Mínimo recomendado |
| --- | --- |
| CPU | 2 vCPU |
| RAM | 2 GB (4 GB recomendado para compilar en el servidor) |
| Disco | 20 GB (más espacio para respaldos) |
| Sistema operativo | Ubuntu Server 24.04 LTS (o Debian 12) |
| Red | Dirección o dominio institucional, puertos 80/443 abiertos, 22 restringido |
| Software | Node.js 24 LTS, PostgreSQL 17, Nginx, Certbot, Git |

Docker es opcional en producción. Se recomienda **PostgreSQL nativo** con un servicio systemd para la aplicación: menos capas que mantener en un único servidor. Si se prefiere Docker, se puede reutilizar `docker-compose.yml` solo para la base de datos, con el puerto ligado a `127.0.0.1`.

## 2. Preparar el servidor

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git nginx ufw postgresql-17   # repositorio PGDG si la distribución no trae la 17
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash - && sudo apt install -y nodejs
sudo adduser --system --group --home /opt/labcontrol labcontrol
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

- Acceso SSH solo con llave; desactivar el inicio de sesión con contraseña y como root.
- PostgreSQL escucha **solo** en `localhost` (`listen_addresses = 'localhost'`).

## 3. Base de datos

Crear la base y los roles con la **misma separación** que en desarrollo (`docker/postgres/init/01-roles.sh`): un superusuario solo para administrar, `labcontrol_migrator` como propietario del esquema, `labcontrol_app` sin DDL ni `BYPASSRLS`, y `labcontrol_rls` sin inicio de sesión. Use contraseñas largas y aleatorias:

```bash
openssl rand -base64 36
```

```bash
sudo -u postgres psql -v ON_ERROR_STOP=1 \
  -v mig="'<CONTRASEÑA_MIGRADOR>'" -v app="'<CONTRASEÑA_APP>'" <<'SQL'
CREATE DATABASE labcontrol;
\c labcontrol
CREATE ROLE labcontrol_migrator LOGIN NOSUPERUSER NOBYPASSRLS CREATEDB NOCREATEROLE PASSWORD :mig;
CREATE ROLE labcontrol_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD :app;
CREATE ROLE labcontrol_rls NOLOGIN NOSUPERUSER BYPASSRLS NOINHERIT;
GRANT labcontrol_rls TO labcontrol_migrator WITH INHERIT FALSE, SET TRUE;
ALTER DATABASE labcontrol OWNER TO labcontrol_migrator;
ALTER DATABASE labcontrol SET timezone TO 'UTC';
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO labcontrol_migrator;
GRANT USAGE ON SCHEMA public TO labcontrol_app;
SQL
```

## 4. Aplicación

```bash
sudo -iu labcontrol
git clone https://github.com/Leon1891/labcontrol.git app && cd app
git switch main                      # solo versiones estables aprobadas
cp .env.example .env && chmod 600 .env
```

`.env` de producción (valores de ejemplo, **nunca** en Git):

```ini
MIGRATION_DATABASE_URL=postgresql://labcontrol_migrator:<CONTRASEÑA_MIGRADOR>@127.0.0.1:5432/labcontrol
DATABASE_URL=postgresql://labcontrol_app:<CONTRASEÑA_APP>@127.0.0.1:5432/labcontrol
JWT_SECRET=<openssl rand -base64 48>
OTP_HMAC_SECRET=<openssl rand -base64 48>
ADMIN_CORREO_INICIAL=<correo institucional de la jefatura>
ADMIN_NOMBRE_INICIAL=<nombre del cargo>
MAIL_HOST=<smtp institucional>
MAIL_PORT=587
MAIL_SECURE=false
MAIL_USER=<usuario smtp>
MAIL_PASSWORD=<contraseña smtp>
MAIL_FROM="LabControl <no-responder@<dominio>>"
APP_URL=https://<dominio-o-subdominio-institucional>
NODE_ENV=production
# Accesos y QR (ACC-02, ACC-03, ACC-04, ACC-11)
DOMINIOS_DOCENTES=unah.edu.hn
DOMINIOS_ESTUDIANTES=unah.hn
QR_SECRETO=<openssl rand -base64 48>
QR_VENTANA_SEGUNDOS=60
LAB_REDES_PERMITIDAS=<red del laboratorio en CIDR, p. ej. 10.20.0.0/16, o vacío>
CONFIAR_PROXY=true   # obligatorio detrás de Nginx: los límites por IP usan X-Forwarded-For
```

> **Importante:** no deje `CONFIAR_PROXY=false` en el VPS. Con `false` todas las solicitudes cuentan como un mismo cliente: el límite de 20 códigos por ventana se agota para todo el laboratorio y la restricción por red no funciona. Si cambia `DOMINIOS_DOCENTES` o `DOMINIOS_ESTUDIANTES`, cree también una migración que actualice los CHECK de dominio (ver `docs/SEGURIDAD.md`).

```bash
npm ci
npm run db:migrate
npm run build
```

**Datos de producción:** el seed actual carga datos **sintéticos** de demostración. En producción **no** se ejecuta `db:seed` tal cual: el inventario real se carga con el importador (INV-12). El administrador inicial se crea con un seed mínimo que debe preparar la Colaboradora 1 (por ejemplo `npm run db:seed -- --solo-admin`) o con un comando documentado.

## 4.1 Inventario y plano en producción

1. `npm run db:migrate` aplica también las migraciones del mapa dinámico (áreas, posiciones, triggers).
2. **No** ejecutar el seed de demostración en producción (crea estaciones sintéticas EST-…).
3. Copiar el Excel institucional al servidor por un canal privado (`scp`) a `/opt/labcontrol/datos-privados/` (permisos 600) y ejecutar primero la vista previa y luego `--aplicar`:
   ```bash
   npm run inventario:importar -- datos-privados/Inventario.xlsx
   npm run inventario:importar -- datos-privados/Inventario.xlsx --aplicar
   ```
4. Ubicar los equipos en el plano desde «Editar distribución» tras la verificación física.
5. Borrar la copia del Excel del servidor si no se necesita (el informe queda en `datos-privados/informes/`).

## 5. Ejecución persistente (systemd)

`/etc/systemd/system/labcontrol.service`:

```ini
[Unit]
Description=LabControl
After=network.target postgresql.service

[Service]
User=labcontrol
WorkingDirectory=/opt/labcontrol/app
EnvironmentFile=/opt/labcontrol/app/.env
ExecStart=/usr/bin/npm start -- -p 3000 -H 127.0.0.1
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
ProtectSystem=full
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now labcontrol
sudo journalctl -u labcontrol -f
```

## 6. Proxy inverso y HTTPS (Nginx + Let's Encrypt)

`/etc/nginx/sites-available/labcontrol`:

```nginx
server {
    listen 80;
    server_name <dominio>;
    client_max_body_size 6m;   # importación de Excel
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;   # sobrescribe, no concatena
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/labcontrol /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d <dominio>
```

Si el VPS solo es accesible dentro de la red institucional sin un dominio público, Let's Encrypt no puede emitir el certificado: hay que solicitar a la unidad de TI un certificado institucional o un subdominio. **HTTPS es obligatorio**: las cookies usan `Secure` en producción.

## 7. Correo

Configurar el SMTP institucional o un proveedor autorizado (por ejemplo Brevo, que tiene un plan gratuito) **con credenciales propias de este proyecto**. No reutilizar las credenciales de Cloud Web. Verificar el remitente (SPF/DKIM) para que los códigos no lleguen a spam.

### Ejemplo con Brevo

1. En Brevo: **Settings → SMTP & API → pestaña SMTP**. Copie el **Login** y genere una **SMTP key** (no confundir con la API key: el relay SMTP solo acepta la clave SMTP).
2. En **Senders & domains**, verifique el dominio o el correo remitente y publique los registros SPF/DKIM que indica Brevo.
3. En el `.env` del VPS:

   ```ini
   MAIL_HOST=smtp-relay.brevo.com
   MAIL_PORT=587
   MAIL_SECURE=false            # 587 usa STARTTLS; la aplicación lo exige fuera del buzón local
   MAIL_USER=<login SMTP de Brevo>
   MAIL_PASSWORD=<clave SMTP>
   MAIL_FROM="LabControl <no-responder@<dominio verificado>>"
   ```

4. Reinicie la aplicación y pida un código con un correo autorizado. En producción el asunto es “Tu código de acceso a LabControl” (sin el código).

### Si el correo no llega

| Registro del servidor | Causa probable |
| --- | --- |
| `[correo] no se pudo enviar el código de acceso (EAUTH)` o `(SMTP 535)` | Login o clave SMTP incorrectos (se usó la API key o el host como usuario) |
| `(ETIMEDOUT)` / `(ECONNECTION)` | El VPS no alcanza el puerto 587 (firewall institucional) |
| Sin error, pero no llega | Remitente sin verificar o SPF/DKIM pendientes: revisar spam y el panel de Brevo |

El usuario siempre ve el mismo mensaje neutro (“Si el correo está autorizado, recibirás un código de 6 dígitos…”), aunque el envío falle: así no se revela qué correos existen. El registro no guarda el destinatario, el código ni las credenciales.

## 8. Actualizaciones

```bash
sudo -iu labcontrol && cd app
/opt/labcontrol/respaldar-bd.sh            # respaldo previo (docs/RESPALDOS.md)
git fetch origin && git switch main && git pull --ff-only
npm ci && npm run db:migrate && npm run build
exit
sudo systemctl restart labcontrol
```

Si algo falla: `git switch --detach <commit-anterior>`, compilar, reiniciar y, si la migración dañó datos, restaurar el respaldo.

## 9. Monitoreo básico

- `systemctl status labcontrol` y `journalctl -u labcontrol --since today`.
- Registros de Nginx: `/var/log/nginx/error.log`.
- Comprobación externa simple: un cron que consulte `https://<dominio>/acceso` cada 5 minutos y avise si no responde 200.
- Espacio en disco: `df -h` (respaldos).
- Actualizaciones de seguridad: `unattended-upgrades`.

## 10. Recuperación ante errores

| Problema | Acción |
| --- | --- |
| La aplicación no arranca | `journalctl -u labcontrol -n 100`; revisar `.env` (la validación de `src/lib/env.ts` indica la variable) |
| 502 en Nginx | Servicio caído: `systemctl restart labcontrol` |
| Error de migración | Restaurar el respaldo previo y volver al commit anterior |
| Base de datos corrupta o borrada | Restaurar el último respaldo (`docs/RESPALDOS.md`) |
| Secreto expuesto | Rotarlo en `.env` y reiniciar; rotar `JWT_SECRET` cierra todas las sesiones |

## 11. Checklist

Ver `09_DESPLIEGUE/Checklist_Produccion.md` en el paquete de entrega.
