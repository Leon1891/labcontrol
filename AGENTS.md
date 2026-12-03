<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Guía para agentes de IA y colaboradoras — LabControl

Este archivo vale para Claude, Codex, Copilot y cualquier asistente. **Léelo completo antes de cambiar código.** Documentos de referencia: [README](README.md), [CONTRIBUTING](CONTRIBUTING.md), [docs/CONTRATOS.md](docs/CONTRATOS.md), [docs/EQUIPO.md](docs/EQUIPO.md), [docs/GUIA_GIT.md](docs/GUIA_GIT.md).

## Contexto

Sistema web de inventario y control de utilización del laboratorio de Ingeniería en Sistemas (UNAH Comayagua). Es un monolito Next.js 16 + React 19 + TypeScript estricto + Tailwind 4 + Prisma 7 + PostgreSQL 17 con Row Level Security. El repositorio es **público**.

## Ramas y responsabilidades

| Rama | Quién | Alcance |
| --- | --- | --- |
| `feat/inventario-laboratorio` | Colaboradora 1 | Inventario, componentes, estaciones, importación de Excel, incidentes, reportes de inventario, respaldos. **Custodia del esquema Prisma.** |
| `feat/accesos-control-uso` | Colaboradora 2 | Autenticación, roles, verificación por correo, QR, mapa, entrada/uso/salida, historial, reportes de uso, endurecimiento de seguridad. |
| `develop` | Integración | Solo mediante PR con la aprobación de la otra colaboradora y el CI en verde. |
| `main` | Propietario | Solo mediante PR desde `develop`, aprobado por el propietario. **Nunca** lo fusiones tú. |

- Confirma la rama con `git branch --show-current` antes de editar. **No trabajes en `main` ni en `develop`.**
- Respeta la matriz de archivos de `docs/CONTRATOS.md` §2. Para tocar archivos de la otra colaboradora o compartidos, señálalo en el PR o abre un Issue con la etiqueta `contrato`.
- **No dupliques** componentes, servicios, entidades, validaciones ni mecanismos de autenticación. Antes de crear algo, busca si ya existe (`src/lib`, `src/components`).

## Antes de cada sesión

1. `git status` (sin cambios ajenos pendientes) → `git fetch origin` → `git pull --ff-only` → `git merge origin/develop`.
2. Revisa los Issues abiertos de tu etiqueta (`gh issue list --label colaboradora-1` o `colaboradora-2`) y elige uno cuyas dependencias estén cumplidas.
3. Comprueba qué está implementado (código y `docs/AUDITORIA.md` §7) antes de proponer cambios.

## Principios

- Concreto, ligero y mantenible. Sin microservicios, sin servicios de pago, sin dependencias innecesarias (justifica cada dependencia nueva en el PR).
- No rediseñes el sistema ni reemplaces tecnologías que funcionan. **Conserva la identidad visual** (`src/app/globals.css`, `src/components/ui.tsx`).
- Textos de interfaz en español. Fechas generadas en el servidor, almacenadas en UTC y mostradas en `America/Tegucigalpa` (`src/lib/formato.ts`).
- No inventes datos: ni códigos patrimoniales, ni resultados de pruebas, ni evidencias, ni nombres de personas. Datos de prueba con el prefijo `DEMO-`.

## Reglas de seguridad obligatorias

- **Toda consulta** a la base de datos desde la aplicación pasa por `conContexto()` (`src/lib/db.ts`). Sin contexto, RLS deniega todo.
- El rol del usuario **nunca** se envía al servidor: PostgreSQL lo deriva con `lc.rol_actual()`.
- La autorización se valida en el servidor (`requerirAdmin`, `exigirAdmin`, `exigirUsuario`, …) **y** en PostgreSQL (RLS). RLS complementa, no sustituye.
- Con RLS, `INSERT … RETURNING` exige que la fila sea legible. Para tablas que el autor no puede leer (auditoría, capturas en contexto sistema), usa `createMany`.
- Un único mecanismo de autenticación: OTP por correo + JWT en cookies HttpOnly (`src/lib/auth`). Los estudiantes lo **reutilizan**.
- No almacenes JWT en `localStorage`. Cookies HttpOnly, SameSite=Lax, Secure en producción.
- La prevención de doble asignación se garantiza en la BD (índices únicos parciales y transacciones), no solo en la interfaz.
- **Nunca** versiones `.env`, el Excel institucional (`datos-privados/`), respaldos, capturas de hardware (`capturas/`), tokens ni números de serie reales.

## Base de datos

- Cambios de esquema: edita `prisma/schema.prisma` y crea una migración con `npx prisma migrate dev --name <verbo_objeto>`.
- Políticas RLS, índices parciales y CHECK: migraciones SQL (`--create-only`). **Nunca edites una migración que ya está en `develop`.**
- Toda tabla nueva: RLS habilitado y forzado, políticas y prueba en `scripts/probar-rls.ts`. Después de cambiar políticas, ejecuta `npm.cmd run test:rls`.

## Git

- Conventional Commits en español: `feat(inventario): …`, `fix(accesos): …`, `test(mapa): …`, `docs: …`.
- `git add` con archivos específicos (no `git add .`).
- **Prohibido:** `git push --force`, `git reset --hard` sobre commits publicados, `git clean -fd`, `git rebase` de ramas compartidas, eliminar ramas de larga duración, fusionar tu propio PR sin revisión, fusionar en `main`.
- PR siempre hacia `develop`, con la plantilla completa y merge con *Create a merge commit*.

## Verificación antes de abrir un PR

`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run test:rls`, `npm.cmd run test:flujo` (con el servidor activo) y `npm.cmd run build`. El CI repite todo en GitHub Actions.
