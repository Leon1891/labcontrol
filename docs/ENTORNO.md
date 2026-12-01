# Entorno de desarrollo

Preparado el 30 de noviembre de 2026 en una computadora nueva (equipo personal de desarrollo, **no pertenece al laboratorio**).

## Diagnóstico inicial

| Elemento | Resultado |
| --- | --- |
| Sistema operativo | Windows 11 Home Single Language, compilación 26300, 64 bits |
| Procesador | Intel Core i3-N305 — 8 núcleos / 8 hilos, x64 |
| Memoria RAM | 7.7 GB utilizables |
| Disco C: | 376.9 GB libres |
| PowerShell | Windows PowerShell 5.1.26100 |
| Visual Studio Code | Instalado previamente |
| Node.js / npm | No instalados |
| Git / GitHub CLI | No instalados |
| Docker Desktop | Ya instalado (29.9.3) y en ejecución |
| WSL 2 | Activo (WSL 3.0.5, kernel 6.18.58.1) — distribuciones Ubuntu y docker-desktop |
| PostgreSQL local | No instalado (se usa Docker, por decisión de proyecto) |
| Puertos 3000, 5432, 5433, 1025, 8025 | Libres |

## Herramientas instaladas (winget, fuentes oficiales)

| Herramienta | Paquete winget | Versión |
| --- | --- | --- |
| Git para Windows | `Git.Git` | 2.56.1 |
| GitHub CLI | `GitHub.cli` | 2.106.0 |
| Node.js LTS | `OpenJS.NodeJS.LTS` | 26.13.1 (npm 11.20.0) |

Los instaladores de Git y Node.js solicitaron elevación (UAC). No se modificó ninguna configuración de seguridad de Windows.

## Servicios del proyecto (Docker Compose)

| Servicio | Imagen | Versión | Puerto (solo 127.0.0.1) |
| --- | --- | --- | --- |
| PostgreSQL | `postgres:17-alpine` | 17.12 | 5433 |
| Buzón de pruebas | `axllent/mailpit:v1.27` | 1.27.11 | 1025 (SMTP), 8025 (web) |

Recursos exclusivos: proyecto Compose `labcontrol`, volumen `labcontrol_pgdata`, contenedores `labcontrol-db` y `labcontrol-mail`.

## Dependencias principales

next 16.4.6 · react 19.3.0 · typescript 5.9.3 · tailwindcss 4.3.3 · prisma / @prisma/client 7.10.1 · @prisma/adapter-pg 7.10.1 · pg 8.23 · zod 4.6.7 · jose 6.2.19 · nodemailer 10.6.2 · lucide-react 1.84 · qrcode 1.5.4.

Se descartó Prisma 8.0.0-rc (versión candidata) en favor de la versión estable 7.10.1.

## Observaciones

- **Política de ejecución de PowerShell**: el equipo tiene la política predeterminada que bloquea `npm.ps1`. Se usa `npm.cmd`, sin cambiar la política. Opcionalmente el usuario puede ejecutar `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- El script de captura se invoca con `-ExecutionPolicy Bypass` solo para ese proceso; no altera la configuración del sistema.
- No fue necesario reiniciar Windows.

## Ruta del proyecto

`C:\LabControl`
