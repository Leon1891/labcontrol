# Política de seguridad

LabControl es un proyecto académico de la UNAH Comayagua. El repositorio es **público**: cualquiera puede leer el código y su historial.

## Reportar una vulnerabilidad

**No** abra un Issue público. Use *Security → Report a vulnerability* (aviso privado de GitHub) en <https://github.com/Leon1891/labcontrol/security>. Si no está disponible, contacte al propietario del repositorio por un medio privado. Incluya los pasos para reproducirla y su impacto, **sin** datos personales reales.

## Lo que nunca debe estar en el repositorio

- Archivos `.env` ni ninguna contraseña, token, clave API, secreto JWT/HMAC o credencial SMTP.
- El Excel del inventario institucional, exportaciones CSV, códigos patrimoniales reales ni números de serie reales.
- Respaldos de base de datos (`.sql`, `.dump`, `.backup`).
- Datos personales de estudiantes o docentes, ni capturas de pantalla que los muestren.
- Configuración privada del VPS (IP, usuarios, llaves SSH).
- Logotipos o documentos institucionales sin autorización.

`.gitignore` bloquea la mayoría de estos archivos, pero la responsabilidad es de quien hace el commit: revise `git status` y `git diff --staged`.

## Si se publica algo por error

1. **Avise de inmediato al propietario.** No intente reescribir el historial por su cuenta.
2. Revoque o rote el secreto expuesto (contraseña de BD, `JWT_SECRET`, `OTP_HMAC_SECRET`, SMTP, token personal de GitHub). Borrar el archivo no basta: el valor queda en el historial y en los clones.
3. Elimine el archivo en un commit nuevo y refuerce `.gitignore`.
4. El propietario decide si reescribe el historial (`git filter-repo`) y hace `push --force`. Esa operación **solo** la autoriza y ejecuta el propietario.

## Controles del proyecto

- Autorización en el servidor y en PostgreSQL (Row Level Security forzado; rol de aplicación sin `BYPASSRLS`).
- Acceso sin contraseñas: OTP de un solo uso almacenado como HMAC; JWT de corta duración en cookies HttpOnly; sesiones revocables.
- CI sin secretos, con permisos `contents: read` y solo el evento `pull_request`.
- Detalle en [docs/SEGURIDAD.md](docs/SEGURIDAD.md) y [docs/AUDITORIA.md](docs/AUDITORIA.md).

## Versiones con soporte

Solo la rama `main` (versión estable) y `develop` (integración).
