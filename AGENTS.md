<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Guía para agentes y colaboradores — LabControl

## Principios
- Concreto, ligero y mantenible. Sin microservicios, sin servicios externos de pago, sin dependencias innecesarias.
- Textos de interfaz en español. Fechas almacenadas en UTC y mostradas en `America/Tegucigalpa` (`src/lib/formato.ts`).
- No inventar datos: no fabricar códigos institucionales, resultados de pruebas ni evidencias.

## Reglas de seguridad obligatorias
- **Toda consulta** a la base de datos desde la aplicación pasa por `conContexto()` (`src/lib/db.ts`). Sin contexto, RLS deniega todo.
- El rol del usuario **nunca** se envía al servidor: PostgreSQL lo deriva con `lc.rol_actual()`.
- La autorización se valida en el servidor (`requerirAdmin`, `exigirAdmin`, …) **y** en PostgreSQL (RLS). RLS complementa, no sustituye.
- Con RLS, `INSERT … RETURNING` exige que la fila sea legible. Para tablas que el autor no puede leer (auditoría, capturas en contexto sistema) usar `createMany`.
- Correos permitidos: solo `@unah.edu.hn` (validación en `src/lib/correo.ts` y CHECK en la base de datos).
- No almacenar JWT en `localStorage`. Cookies HttpOnly, SameSite=Lax, Secure en producción.
- No versionar `.env`, capturas de hardware (`capturas/`), tokens ni números de serie reales.

## Base de datos
- Cambios de esquema: editar `prisma/schema.prisma` y crear migración con `npx prisma migrate dev --name <nombre>`.
- Políticas RLS, índices parciales y CHECK: migraciones SQL (`--create-only`). Nunca editar una migración ya aplicada.
- Después de cambiar políticas: `npm.cmd run test:rls`.

## Verificación antes de entregar
`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:rls`, `npm.cmd run test:flujo` (con el servidor activo) y `npm.cmd run build`.
