# Auditoría técnica, de seguridad y evaluación de avance

**Proyecto:** LabControl, sistema de inventario y control de utilización del laboratorio de Ingeniería en Sistemas (UNAH Comayagua).
**Fecha de elaboración:** 3 de diciembre de 2026
**Base auditada:** `main` @ `498fdd5` (merge del PR del Avance 1), copia local `C:\LabControl`.
**Repositorio:** <https://github.com/Leon1891/labcontrol> (público)

> Este documento distingue lo **verificado mediante ejecución** de lo **revisado en el código** y de lo **pendiente**. Ningún resultado fue estimado ni inventado.

---

## 1. Estado del repositorio al iniciar

| Elemento | Hallazgo |
| --- | --- |
| Carpeta original | `C:\LabControl`. No se volvió a clonar el repositorio. |
| Remoto | `origin` → `https://github.com/Leon1891/labcontrol.git` |
| Visibilidad | **Pública** (verificado con la API de GitHub). |
| Rama local activa | `feat/avance-1`, sincronizada con `origin/feat/avance-1`. |
| `main` local | 12 commits por detrás de `origin/main`. Era solo una referencia desactualizada; no había trabajo local perdido. |
| `origin/main` | `498fdd5`: contiene todo `feat/avance-1` (PR #1 fusionado el 1 de diciembre de 2026). |
| Cambios sin commit | Ninguno. |
| Commits sin publicar | Ninguno. |
| Archivos sin seguimiento | Solo los ignorados a propósito: `.env`, `.next/`, `node_modules/`, `capturas/`, `tmp/` (material de trabajo de la entrega del Avance 1), `.claude/`. |
| Ejecución anterior interrumpida | No había ramas, Issues, workflows ni la carpeta `LAB_UNAH_ENTREGA_EQUIPO` de esta tarea. Lo previo corresponde a la entrega del Avance 1: `tmp/` y las carpetas `LabControl_Avance_1` y `LabControl_Documentos` del Escritorio. Se reutilizaron las capturas de pantalla como referencias visuales. |
| Base común elegida | `origin/main` @ `498fdd5`, la versión más completa: no hay trabajo que exista solo en la computadora local. |

## 2. Tecnologías y versiones (verificadas en `package.json` / `node_modules`)

| Capa | Tecnología |
| --- | --- |
| Framework | Next.js **16.4.6** (App Router, Turbopack, `src/proxy.ts` en lugar de `middleware.ts`) |
| UI | React **19.3.0**, Tailwind CSS **4.3.3**, lucide-react |
| Lenguaje | TypeScript 5 en modo estricto |
| Datos | PostgreSQL **17** (Docker Compose), Prisma **7.10.1** con `@prisma/adapter-pg` |
| Validación | Zod 4 |
| Autenticación | OTP por correo + JWT (jose) en cookies HttpOnly, sesiones revocables en BD |
| Correo | Nodemailer; Mailpit como buzón local en desarrollo |
| Otros | qrcode, PowerShell + CIM (captura de hardware) |
| Gestor de paquetes | **npm** (`package-lock.json`). En PowerShell se usa `npm.cmd`. |
| Node.js | `engines: >=20.9`. Probado localmente con Node 26.13.1. El CI usa Node 24 LTS. |

**Base de datos:** ya está definida (PostgreSQL 17) y no se cambió. Es adecuada para el VPS: gratuita, robusta, con integridad referencial, índices parciales y Row Level Security, que el proyecto ya aprovecha.

## 3. Arquitectura observada

Monolito modular Next.js (detalle en [ARQUITECTURA.md](ARQUITECTURA.md)):

- **Rutas privadas** (`src/app/(portal)`): `/` (inicio), `/laboratorio`, `/inventario`, `/inventario/nueva`, `/inventario/[codigo]`, `/inventario/[codigo]/editar`, `/inventario/componentes`, `/historial`, `/administracion`; `/qr` (solo administradores).
- **Rutas públicas**: `/acceso`. **API**: `POST /api/capturas` (token temporal), `GET /api/auth/renovar`.
- **Server Actions**: `src/app/acciones/{inventario,laboratorio,administracion}.ts`, `src/app/acceso/acciones.ts`.
- **Servicios** (`src/lib`): `auth/{jwt,otp,sesion}.ts`, `db.ts` (`conContexto` con RLS), `consultas.ts`, `correo.ts`, `mail.ts`, `hardware.ts`, `capturas.ts`, `estado.ts`, `mapa.ts`, `formato.ts`, `limite.ts`, `auditoria.ts`, `env.ts`.
- **Componentes reutilizables**: `src/components/{ui,navegacion,marca}.tsx`.
- **Modelo**: 14 tablas (ver [MODELO_DATOS.md](MODELO_DATOS.md)), 4 migraciones, RLS habilitado y forzado en todas las tablas de negocio, rol de aplicación sin `BYPASSRLS`.

## 4. Verificaciones ejecutadas (3 de diciembre de 2026)

| Verificación | Comando | Resultado |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | ✅ Sin errores |
| Lint | `npm run lint` | ✅ Sin errores ni advertencias |
| Esquema Prisma | `npx prisma validate` | ✅ Válido |
| Pruebas RLS (PostgreSQL real) | `npm run test:rls` | ✅ 28/28 |
| Compilación de producción | `npm run build` | ✅ 14 rutas generadas |
| Pruebas funcionales (servidor de producción local) | `npm start` + `npm run test:flujo` | ✅ 25/25 |
| Pruebas unitarias (añadidas en esta preparación) | `npm test` (Vitest) | ✅ 18/18 |
| Auditoría de dependencias | `npm audit --omit=dev` | ⚠️ 3 altas, todas transitivas de la **CLI de Prisma** (`effect` → `@prisma/config` → `prisma`). Ver §6. |

**No ejecutadas en esta auditoría:** pruebas E2E de interfaz (no existen); pruebas manuales nuevas en teléfono o tableta (las del Avance 1 constan en [PRUEBAS.md](PRUEBAS.md)); despliegue en VPS (no disponible); envío de correo real (no hay credenciales SMTP).

## 5. Calidad del código y deuda técnica

**Fortalezas:** TypeScript estricto sin errores; validación Zod en servidor; autorización en servidor y en PostgreSQL (RLS); ocupación simultánea impedida por un índice único parcial (`sesiones_uso`) y no solo por la interfaz; fechas en UTC y visualización en `America/Tegucigalpa`; auditoría inmutable; seed idempotente; sin dependencias superfluas.

**Deuda y errores encontrados:**

| # | Hallazgo | Severidad | Tarea |
| --- | --- | --- | --- |
| D1 | No existía un framework de pruebas unitarias ni CI. | Media | **Resuelto:** Vitest + GitHub Actions |
| D2 | `ipCliente()` confía en `X-Forwarded-For` sin verificar que exista un proxy de confianza: el límite por IP puede evadirse falsificando la cabecera. | Media | ACC-11 |
| D3 | El limitador de solicitudes vive en memoria: es válido para una sola instancia y se reinicia con el proceso. | Baja | ACC-11 (documentar) |
| D4 | Dominio docente fijo en código (`src/lib/correo.ts`) y en un CHECK de BD; los estudiantes (`@unah.hn`) se rechazan explícitamente. Contradice el flujo de estudiantes requerido. | Alta (funcional) | ACC-01, ACC-02 |
| D5 | El QR (`/qr`) es estático y apunta a `/acceso` solo para docentes; no hay flujo de estudiante ni medida contra registros remotos. | Alta (funcional) | ACC-03, ACC-04 |
| D6 | El estado `EN_PROCESO` de incidencias existe en el modelo pero no se usa en la interfaz; solo hay reportar y resolver. | Media | INV-07 |
| D7 | No hay edición de componentes ni cambio de estado (dañado/retirado) desde la interfaz. | Media | INV-03 |
| D8 | El mapa no se actualiza solo: depende de `router.refresh()` tras una acción propia. | Media | ACC-07 |
| D9 | No hay cierre de sesiones de uso abandonadas. | Media | ACC-06 |
| D10 | No hay reportes administrativos ni exportación. | Media | INV-09, ACC-09 |
| D11 | `docs/ACCESO.md` mencionaba la IP privada de la red doméstica de desarrollo. | Baja | **Resuelto** (se reemplazó por un marcador) |
| D12 | La distribución del mapa es **provisional** (`src/lib/mapa.ts`). | Baja (dependencia externa) | INV-13 |
| D13 | `npm run typecheck` fallaba en un **clon nuevo** (`Cannot find name 'PageProps'`): los tipos globales de rutas de Next.js 16 solo existían después de `next dev` o `next build`. Lo detectó el primer CI. | Media (reproducibilidad) | **Resuelto:** `typecheck` ejecuta ahora `next typegen && tsc --noEmit` |

**Rendimiento:** adecuado para un laboratorio (~20 estaciones). Las páginas se renderizan por petición; Prisma usa un pool de 10 conexiones. No se detectaron consultas N+1 críticas en `consultas.ts`. No se hicieron pruebas de carga.

**Preparación para producción:** el código compila y tiene cabeceras de seguridad. Faltan: HTTPS/proxy inverso, SMTP real, variables de producción, respaldos automáticos y servicio persistente. Ver [DESPLIEGUE_VPS.md](DESPLIEGUE_VPS.md).

## 6. Auditoría de seguridad del repositorio público

Se revisaron **todos los archivos versionados y todo el historial** (`git log --all -p`) en busca de credenciales, archivos sensibles y datos personales.

| Categoría | Resultado |
| --- | --- |
| Archivos `.env` versionados | ✅ Ninguno; solo `.env.example` con valores `cambiar`. |
| Tokens (GitHub, AWS, Brevo, claves privadas PEM) | ✅ Ninguno en el historial. |
| Cadenas de conexión con contraseña real | ✅ Ninguna. Solo plantillas con variables (`$mig`, `$app`) en `scripts/configurar-entorno.ps1`. |
| Secretos JWT / HMAC | ✅ Ninguno; se generan aleatoriamente en `.env` local. |
| Credenciales de correo | ✅ Ninguna (`MAIL_USER` y `MAIL_PASSWORD` vacíos). |
| Excel de inventario, respaldos `.sql`/`.dump`, documentos institucionales | ✅ No versionados. |
| Capturas de hardware con números de serie | ✅ No versionadas (`/capturas/`, `*.captura.json` en `.gitignore`). |
| Datos personales | ✅ Solo correos ficticios de demostración (`*.demo@unah.edu.hn`, `nombre@unah.edu.hn`). |
| Códigos patrimoniales reales | ✅ No; el seed usa el prefijo `DEMO-`. |
| Infraestructura interna | ⚠️ **Baja:** `docs/ACCESO.md` (commit `b69dc28`) incluía una IP privada de red local `192.168.x.x` de la red doméstica de desarrollo. No es accesible desde Internet ni pertenece a la infraestructura de la UNAH. **Se eliminó de la versión actual.** Sigue en el historial; no se recomienda reescribirlo por un riesgo tan bajo. |
| Logotipos institucionales | ✅ No versionados (`public/brand/` vacío a propósito). |
| Vulnerabilidades de dependencias | ⚠️ `effect <=3.22.0` (ReDoS, GHSA-7589-6fvf-x4pw), arrastrado por la CLI de Prisma 7.10.1. Afecta a la herramienta de migraciones, no al código de la aplicación en ejecución. La única corrección que propone npm degrada a Prisma 6 (cambio incompatible), así que no se aplicó. Tarea COM-04: actualizar Prisma cuando publique una versión corregida. |

**Conclusión:** no hay hallazgos críticos. No hace falta revocar ni rotar credenciales, ni reescribir el historial.

**Medidas añadidas:** `.gitignore` bloquea ahora `*.xlsx`, `*.xls`, `*.csv`, `*.sql`, `*.dump`, `*.backup` y la carpeta `datos-privados/`, salvo los archivos sintéticos explícitos (`*sintetico*`). Se agregaron `SECURITY.md` y un workflow de CI sin secretos que usa `pull_request` (nunca `pull_request_target`) con permisos `contents: read`.

**Procedimiento ante una exposición futura** (por ejemplo, si alguien sube un `.env` o el Excel real):
1. Revocar o rotar **de inmediato** el secreto expuesto (contraseña de BD, `JWT_SECRET`, `OTP_HMAC_SECRET`, credenciales SMTP). Rotar `JWT_SECRET` invalida todas las sesiones.
2. Eliminar el archivo en un commit nuevo y reforzar `.gitignore`.
3. Avisar al propietario. La reescritura del historial (`git filter-repo`) y el `push --force` **solo los autoriza y ejecuta el propietario**, porque afectan a todos los clones.
4. Si se expuso el inventario institucional, avisar a la autoridad del departamento.

## 7. Evaluación real del avance

**Escala por funcionalidad:** ✅ Terminada y verificada · 🧪 Implementada, pendiente de pruebas · 🟡 Parcial · 🎨 Solo visual · ⏳ Pendiente · ⛔ Bloqueada por dependencia externa.

**C1** = Colaboradora 1 (inventario) · **C2** = Colaboradora 2 (accesos y control de uso) · **P** = propietario.

| # | Área | Peso | Avance | Clasificación | Implementado / verificado | Pendiente | Datos simulados | Dificultad restante | Prioridad | Resp. | Evidencia |
| --- | --- | ---: | ---: | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interfaz gráfica general | 4 | 85 % | ✅ | Navegación, dashboard, identidad visual | Pantallas nuevas con el mismo estilo | — | Baja | Media | C1/C2 | `src/components/*`, capturas del Avance 1 |
| 2 | Diseño responsivo | 3 | 70 % | 🟡 | Probado en móvil y escritorio (Avance 1) | Tableta y pantallas nuevas | — | Baja | Media | C2 | `01b_acceso_movil.png`, `03b_mapa_interactivo_movil.png` |
| 3 | Mapa visual del laboratorio | 6 | 70 % | 🟡 | SVG en L, posiciones desde BD, estados, selección, teclado | Refresco automático, panel de detalle, distribución definitiva | Plano provisional | Media | Alta | C2 | `laboratorio/mapa.tsx`, `lib/mapa.ts` |
| 4 | Gestión de estaciones | 5 | 85 % | ✅ | Alta, edición, búsqueda, filtros, ficha, estados | Ajustes según el Excel definitivo | Estaciones `EST-21…39` sintéticas | Baja | Media | C1 | `inventario/*`, `test:flujo` |
| 5 | Inventario de componentes | 5 | 65 % | 🟡 | Registro, asociación, sustitución, historial | Edición, cambio de estado, filtros | Códigos `DEMO-` | Media | Alta | C1 | `inventario/componentes/*` |
| 6 | Base de datos | 8 | 85 % | ✅ | 14 tablas, migraciones, RLS, seed idempotente | Tablas de importación y rol estudiante | Seed sintético | Media | Alta | C1 | `test:rls` 28/28 |
| 7 | Importación desde Excel | 7 | 0 % | ⏳ / ⛔ parcial | — | Todo (con Excel sintético); el definitivo depende de P | Excel sintético preparado | Alta | Alta | C1 | — |
| 8 | Autenticación | 6 | 85 % | ✅ | OTP + JWT + sesiones revocables para docentes | Extender a estudiantes sin duplicar | Mailpit | Media | Alta | C2 | `ARQUITECTURA.md`, `test:flujo` |
| 9 | Roles y permisos | 5 | 55 % | 🟡 | ADMINISTRADOR e INGENIERO, servidor + RLS | Rol ESTUDIANTE y matriz completa | — | Media | Alta | C2 | `lib/auth/sesion.ts`, migración RLS |
| 10 | Gestión de administradores | 3 | 80 % | ✅ | Cambio de rol, revocación | Evitar quitarse el último administrador (verificar) | Admin demo | Baja | Media | C2 | `acciones/administracion.ts` |
| 11 | Docentes e ingenieros | 3 | 80 % | ✅ | Autorizar, revocar, listar | Búsqueda y paginación | Usuarios demo | Baja | Baja | C2 | `/administracion` |
| 12 | Validación por correo institucional | 4 | 60 % | 🟡 | Dominio docente, OTP, Mailpit | Dominios configurables, dominio estudiante, SMTP real | Mailpit | Media | Alta | C2 | `lib/correo.ts` |
| 13 | Acceso mediante QR | 5 | 20 % | 🎨 / 🟡 | QR imprimible estático hacia `/acceso` | Flujo de estudiante, QR rotativo, mitigaciones | — | Alta | Alta | C2 | `app/qr/page.tsx` |
| 14 | Registro de entradas | 3 | 75 % | 🧪 | Entrada única abierta (índice parcial) | Estudiantes, pruebas automatizadas | — | Baja | Alta | C2 | `acciones/laboratorio.ts` |
| 15 | Registro de salidas | 3 | 75 % | 🧪 | Salida y liberación de estaciones | Sesiones abandonadas | — | Media | Alta | C2 | `acciones/laboratorio.ts` |
| 16 | Disponibilidad de computadoras | 4 | 75 % | 🧪 | Derivada de sesiones e incidencias | Actualización periódica | — | Baja | Alta | C2 | `lib/estado.ts` (pruebas unitarias) |
| 17 | Registro de incidentes | 5 | 45 % | 🟡 | Reportar falla, resolver (admin) con mantenimiento | `EN_PROCESO`, seguimiento, listado, historial | — | Media | Alta | C1 | `acciones/laboratorio.ts` |
| 18 | Historial de utilización | 4 | 50 % | 🟡 | Página `/historial` | Filtros, duración, paginación, exportación | — | Media | Media | C2 | `historial/page.tsx` |
| 19 | Reportes administrativos | 4 | 5 % | ⏳ | Contadores del dashboard | Reportes de uso e inventario, CSV | — | Media | Media | C1 + C2 | — |
| 20 | Seguridad | 5 | 75 % | ✅ / 🟡 | RLS, cookies seguras, OTP con HMAC, cabeceras, auditoría | D2, CSP, pruebas de roles nuevos | — | Media | Alta | C2 | `SEGURIDAD.md`, `test:rls` |
| 21 | Pruebas automatizadas | 4 | 35 % → 45 % | 🟡 | RLS 28, flujo 25, unitarias 18 (nuevas), CI | E2E, concurrencia, importador | — | Media | Alta | C1 + C2 | Este documento |
| 22 | Documentación | 2 | 70 % → 90 % | ✅ | Avance 1 + guías de esta preparación | Mantenerla al día | — | Baja | Media | Todas | `docs/` |
| 23 | Despliegue en el VPS | 2 | 10 % | ⛔ | `next build` y `next start` funcionan | Servidor, HTTPS, dominio, SMTP, respaldos | — | Media | Media | P + C1 + C2 | `DESPLIEGUE_VPS.md` |

### Porcentaje global ponderado

- **Criterio:** el peso refleja el valor funcional para el laboratorio y la dificultad de cada área (suma 100). El porcentaje de cada área mide **funcionalidad operativa comprobada**, no la apariencia: una pantalla sin lógica de servidor cuenta como máximo un 20 %.
- **Avance inicial (antes de esta preparación):** Σ(peso × avance) = **58,8 % ≈ 59 %**.
- **Después de la preparación** (pruebas unitarias, CI y documentación): **≈ 60 %**. La preparación casi no suma funcionalidad: reduce el riesgo y permite trabajar en paralelo.
- **Incertidumbre:** ±5 puntos, sobre todo por la importación (depende del Excel real) y el QR (depende de las decisiones antifraude).

### Esfuerzo restante estimado

| Bloque | Horas (rango) |
| --- | --- |
| Colaboradora 1: inventario, BD, importación, incidentes, respaldos | 92 – 146 h |
| Colaboradora 2: accesos, QR, mapa, uso, historial, seguridad | 104 – 154 h |
| Compartido: E2E, integración final, despliegue | 30 – 44 h |
| **Total** | **≈ 226 – 344 h** |

Con unas 10 h semanales por colaboradora, son entre **11 y 17 semanas** de calendario. Las fechas no se fijan aquí: las acuerda el equipo.

**Principales incertidumbres:** estructura real del Excel; dominios institucionales definitivos; disponibilidad de SMTP institucional; características del VPS; experiencia previa de las colaboradoras con Next.js 16 y Prisma 7.


---

## Auditoría actualizada — 5 de diciembre de 2026 (finalización integral)

Mismo criterio y pesos que la evaluación anterior (funcionalidad **comprobada**, no apariencia). Evidencia: pruebas en `docs/PRUEBAS.md`.

| # | Área | Peso | Antes | Ahora | Evidencia / lo que falta |
| --- | --- | :-: | :-: | :-: | --- |
| 1 | Interfaz gráfica general | 4 | 85 % | 92 % | Logotipo de la carrera; pantallas nuevas con el mismo estilo |
| 2 | Diseño responsivo | 3 | 70 % | 85 % | Editor y inventario probados a 375×812; tableta sin prueba formal |
| 3 | Mapa visual del laboratorio | 6 | 70 % | 92 % | Posiciones en BD, editor, persistencia, concurrencia. Falta la distribución física real |
| 4 | Gestión de estaciones | 5 | 85 % | 92 % | Inventario real importado, categorías, ubicación vigente |
| 5 | Inventario de componentes | 5 | 65 % | 85 % | Edición/filtros (C1), pendientes, serie y número de parte, CSV. Faltan códigos de monitores |
| 6 | Base de datos | 8 | 85 % | 95 % | 19 tablas, 13 migraciones, triggers e índices parciales |
| 7 | Importación desde Excel | 7 | 0 % | 85 % | Importador idempotente aplicado al Excel real; sin pantalla web de carga |
| 8 | Autenticación | 6 | 85 % | 90 % | Docentes y estudiantes (C2); SMTP real pendiente |
| 9 | Roles y permisos | 5 | 55 % | 85 % | ESTUDIANTE, matriz por rol, RLS 85/85 |
| 10 | Gestión de administradores | 3 | 80 % | 80 % | Sin cambios |
| 11 | Docentes e ingenieros | 3 | 80 % | 80 % | Sin cambios |
| 12 | Validación por correo institucional | 4 | 60 % | 75 % | Dominio estudiantil (C2); SMTP real pendiente |
| 13 | Acceso mediante QR | 5 | 20 % | 75 % | QR rotativo y flujo de estudiante (C2) |
| 14 | Registro de entradas | 3 | 75 % | 90 % | Estudiantes, pruebas |
| 15 | Registro de salidas | 3 | 75 % | 90 % | Cierre automático, observaciones |
| 16 | Disponibilidad de computadoras | 4 | 75 % | 90 % | Actualización periódica, disponibilidad por área |
| 17 | Registro de incidentes | 5 | 45 % | 75 % | Componente afectado, EN_PROCESO, solución, atención por ingeniero; falta un listado global |
| 18 | Historial de utilización | 4 | 50 % | 85 % | Filtros y exportación (C2); posición y responsable |
| 19 | Reportes administrativos | 4 | 5 % | 65 % | Reporte de uso (C2) y CSV del inventario |
| 20 | Seguridad | 5 | 75 % | 85 % | Triggers de integridad, uso inmutable, revisión de secretos |
| 21 | Pruebas automatizadas | 4 | 45 % | 80 % | 92 + 39 + 85 + 12 + 20 escenarios; sin E2E de navegador |
| 22 | Documentación | 2 | 90 % | 90 % | Actualizada |
| 23 | Despliegue en el VPS | 2 | 10 % | 25 % | Preparado, no ejecutado |

**Porcentaje global ponderado: Σ(peso × avance) = 83,85 % ≈ 84 %** (antes ≈ 60 %). Incertidumbre ±4 puntos, sobre todo por la verificación física del inventario y el despliegue.

### Seguridad del repositorio (revisión del 5 de diciembre)

- `.env*`, `*.xlsx` y `datos-privados/` están ignorados; los únicos .xlsx versionados son los sintéticos de `docs/recursos/`.
- `.env.example` solo contiene marcadores (`cambiar`).
- Antes de publicar se reemplazaron por valores ficticios algunos códigos institucionales reales usados como ejemplo en comentarios y pruebas **de commits aún no publicados** (no se reescribió historial publicado).
- No se encontraron contraseñas, secretos JWT, tokens ni credenciales de correo en archivos versionados.
