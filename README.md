# LabControl

**Sistema de inventario y control de utilización de laboratorios**
Ingeniería en Sistemas — UNAH Campus Comayagua · Versión **1.1.0**

[![CI](https://github.com/Leon1891/labcontrol/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/Leon1891/labcontrol/actions/workflows/ci.yml)

LabControl es una aplicación web para inventariar las computadoras y componentes del laboratorio de Ingeniería en Sistemas, mostrar en un mapa qué estaciones están libres, ocupadas o fuera de servicio, y registrar quién usa cada equipo, cuándo y durante cuánto tiempo.

> **Proyecto académico** de la asignatura Arquitectura de Computadoras. **No** es un sistema oficial de la UNAH. Se ejecuta hoy en una computadora local; el despliegue en el VPS universitario está documentado y pendiente de autorización. El repositorio es público y **no** contiene el inventario institucional, respaldos ni datos personales: las capturas de este README usan datos sintéticos.

**¿Primera vez aquí?** Lea el [Manual de Continuidad, Instalación, Administración y Desarrollo](docs/MANUAL_CONTINUIDAD.md) (20 capítulos) y la [guía de lectura](docs/LEER_PRIMERO.md).

## Problema que resuelve

El control del laboratorio se llevaba en hojas de cálculo y de forma manual. Era difícil saber qué equipos y componentes existen y con qué código, qué computadoras están disponibles, quién las usó y qué fallas siguen pendientes.

**Objetivo general:** una herramienta web ligera, segura y fácil de mantener que centralice el inventario físico y el control de utilización, con acceso mediante correo institucional y QR.

## Capturas (datos sintéticos)

| Mapa del laboratorio | Inicio | Móvil |
| --- | --- | --- |
| ![Mapa](docs/capturas/mapa.png) | ![Inicio](docs/capturas/inicio.png) | ![Mapa en móvil](docs/capturas/mapa-movil.png) |

## Estado del proyecto (9 de diciembre de 2026)

**Software: avance estimado 95 %.** Todas las funciones previstas están implementadas y probadas. Falta infraestructura institucional: VPS, dominio, HTTPS y correo institucional.
**Inventario físico: 71,3 % confirmado** (134 de 188 componentes). El sistema permite completar el resto desde la interfaz.

| Área | Estado |
| --- | --- |
| Base de datos PostgreSQL 17 con 17 migraciones, RLS forzado, CHECK y triggers | ✅ Probada (`test:rls` 89/89) |
| Inventario real: 23 equipos, 188 componentes y 21 sillas importados del Excel institucional | ✅ Importación idempotente |
| Monitores (`Monitores.xlsx`): 19 integrados por equipo; 23 de 23 equipos con monitor | ✅ |
| Estados «Pendiente de registrar» / «Pendiente de verificación», panel de seguimiento y edición auditada | ✅ |
| Equipos y componentes: registro, edición, estados, búsqueda, filtros, sustitución e historial | ✅ |
| Captura automática de hardware (PowerShell + CIM) | ✅ |
| Mapa con posiciones físicas, editor de distribución y área de prácticas separada | ✅ (las computadoras reales aún no están ubicadas: su posición se confirma en el aula) |
| Entrada, uso y salida por rol; cierre automático; historial, reportes y CSV | ✅ |
| Incidencias con línea de tiempo, asignación, resolución y mantenimiento | ✅ |
| Acceso sin contraseñas (OTP), roles ADMINISTRADOR / INGENIERO / ESTUDIANTE, QR rotativo | ✅ |
| Lanzador y detención con accesos directos de Windows; respaldo y restauración verificados | ✅ |
| Despliegue en el VPS universitario | ⏳ Documentado, no ejecutado |

Pendientes detallados: [docs/PENDIENTES.md](docs/PENDIENTES.md) · Plan: [ROADMAP.md](ROADMAP.md) · Cambios: [CHANGELOG.md](CHANGELOG.md).

## Tecnologías

Next.js 16.4 (App Router) · React 19.3 · TypeScript 5.9 estricto · Tailwind CSS 4.3 · Prisma 7.10 · PostgreSQL 17 · Zod 4 · jose (JWT) · Nodemailer · qrcode · Lucide · Vitest 4 · PowerShell + CIM · Docker Compose · GitHub Actions.

## Arquitectura

Monolito modular, sin servicios externos de pago:

```
Navegador ──► Next.js 16 (Server Components + Server Actions + proxy.ts)
                    │  conContexto(): rol sin privilegios + contexto RLS por transacción
                    ▼
              PostgreSQL 17 (Row Level Security forzado)   ·   SMTP (Mailpit en local)
```

Diagramas: [arquitectura](docs/diagramas/arquitectura.svg) · [modelo de datos](docs/diagramas/modelo-datos.svg) · [flujos](docs/diagramas/flujos-operaciones.svg). Detalle en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md), [docs/MODELO_DATOS.md](docs/MODELO_DATOS.md) y [docs/CONTRATOS.md](docs/CONTRATOS.md).

## Requisitos

- Windows 10/11 de 64 bits (también funciona en Linux y macOS con los comandos `npm`)
- Node.js LTS vigente (mínimo 20.9; la entrega se probó con 26.13.1) y npm
- Docker Desktop (WSL 2 en Windows)
- Git
- 8 GB de RAM como mínimo (16 GB recomendados)

## Instalación desde cero

Guía paso a paso: [Manual, capítulo 5](docs/MANUAL_CONTINUIDAD.md#capítulo-5-instalación-desde-cero) e [INSTALACION_WINDOWS.md](docs/INSTALACION_WINDOWS.md).

```powershell
git clone https://github.com/Leon1891/labcontrol.git LabControl
cd LabControl
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\preparar-entorno.ps1
powershell -ExecutionPolicy Bypass -File scripts\crear-accesos-directos.ps1
```

El primer script genera un `.env` con secretos aleatorios, instala las dependencias (`npm ci`), inicia PostgreSQL y Mailpit con Docker, aplica las migraciones, crea **solo la estructura** del laboratorio (sin equipos ni usuarios ficticios) y ejecuta las pruebas rápidas. El segundo crea en el escritorio los accesos **LabControl UNAH**, **Detener LabControl** y **LabControl - Demostración (datos de prueba)**.

Después:

- restaure el respaldo autorizado (`scripts\restaurar-labcontrol.ps1`) o importe el Excel institucional (`npm.cmd run inventario:importar`);
- registre al administrador real con `npm.cmd run admin:registrar`.

| Dirección | Para qué |
| --- | --- |
| <http://localhost:3000> | Aplicación |
| <http://localhost:8025> | Buzón local: aquí llegan los códigos de acceso (nada sale a Internet) |
| <http://127.0.0.1:3100> | Demostración con datos sintéticos (base aislada `labcontrol_pruebas`) |

> En PowerShell con la política de ejecución predeterminada, use `npm.cmd` y `npx.cmd`.

### Configuración

Todas las variables están en [`.env.example`](.env.example). El archivo `.env` real **nunca** se versiona. [docs/ENTORNO.md](docs/ENTORNO.md) explica cada variable.

### Comandos

| Comando | Acción |
| --- | --- |
| `npm.cmd run dev` | Servidor de desarrollo con recarga automática |
| `npm.cmd run db:up` / `db:down` | Iniciar / detener PostgreSQL y Mailpit |
| `npm.cmd run db:migrate` | Aplicar migraciones |
| `npm.cmd run db:seed` | Estructura del laboratorio (idempotente, sin datos ficticios) |
| `npm.cmd run db:seed:pruebas` | Datos sintéticos, **solo** en una base cuyo nombre contenga «prueba» |
| `npm.cmd run inventario:importar` / `inventario:monitores` | Importar Excel (vista previa; `--aplicar` para importar) |
| `npm.cmd run admin:registrar` | Registrar el administrador |
| `npm.cmd run datos:verificar` | Auditar que la base real no tenga datos ficticios |

## Pruebas y compilación

```powershell
npm.cmd run typecheck          # TypeScript
npm.cmd run lint               # ESLint
npm.cmd test                   # 147 pruebas unitarias (Vitest)
npm.cmd run test:rls           # 89 comprobaciones de RLS, CHECK y triggers (base de pruebas)
npm.cmd run test:concurrencia  # 12 operaciones simultáneas (base de pruebas)
npm.cmd run test:escenarios    # 20 escenarios de aceptación (base de pruebas)
npm.cmd run test:flujo         # 39 rutas y protecciones HTTP (servidor en marcha)
npm.cmd run build              # compilación de producción
```

Resultados del 9/12/2026 y procedimiento: [Manual, capítulo 12](docs/MANUAL_CONTINUIDAD.md#capítulo-12-pruebas-y-mantenimiento) y [docs/PRUEBAS.md](docs/PRUEBAS.md). GitHub Actions ejecuta las verificaciones en cada Pull Request hacia `develop` y `main`.

## Estructura

```
.github/              CI, plantillas de PR e Issues, CODEOWNERS
docker/postgres/      creación de roles de base de datos
docs/                 manual de continuidad, arquitectura, datos, seguridad, VPS, respaldos
docs/diagramas/       diagramas SVG
prisma/               esquema, 17 migraciones (incluyen RLS) y seed de estructura
scripts/              lanzador, detención, respaldos, importadores y pruebas de integración
src/app/              páginas, Server Actions y rutas API
src/components/       componentes de interfaz compartidos
src/lib/              autenticación, base de datos, lógica de negocio y servicios
tests/unit/           pruebas unitarias
```

## Colaboración

```
main ← develop ← feat/…   (una rama por tarea, Pull Request con revisión y CI)
```

- `main`: versiones estables etiquetadas (`v1.0.0`, `v1.0.1`, `v1.1.0`), solo mediante PR desde `develop`.
- Commits en formato [Conventional Commits](https://www.conventionalcommits.org/es/) en español.
- Integración con *merge commits* para conservar la autoría. Sin `--force`.
- Procedimiento: [CONTRIBUTING.md](CONTRIBUTING.md), [docs/GUIA_GIT.md](docs/GUIA_GIT.md) y el [Manual, capítulo 11](docs/MANUAL_CONTINUIDAD.md#capítulo-11-git-y-trabajo-colaborativo). Los asistentes de IA siguen [AGENTS.md](AGENTS.md).

## Documentación

| Documento | Contenido |
| --- | --- |
| [docs/LEER_PRIMERO.md](docs/LEER_PRIMERO.md) | Por dónde empezar y en qué orden leer |
| [docs/MANUAL_CONTINUIDAD.md](docs/MANUAL_CONTINUIDAD.md) | Manual de continuidad, instalación, administración y desarrollo (20 capítulos) |
| [CHANGELOG.md](CHANGELOG.md) · [ROADMAP.md](ROADMAP.md) · [docs/PENDIENTES.md](docs/PENDIENTES.md) | Cambios por versión, plan y pendientes |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) · [docs/MODELO_DATOS.md](docs/MODELO_DATOS.md) · [docs/MAPA_DINAMICO.md](docs/MAPA_DINAMICO.md) | Diseño técnico |
| [docs/CONTRATOS.md](docs/CONTRATOS.md) | Permisos, estados y contratos de integración |
| [docs/INSTALACION_WINDOWS.md](docs/INSTALACION_WINDOWS.md) · [docs/EJECUCION_LOCAL.md](docs/EJECUCION_LOCAL.md) · [docs/ENTORNO.md](docs/ENTORNO.md) | Instalación, ejecución local y variables |
| [docs/DESPLIEGUE_VPS.md](docs/DESPLIEGUE_VPS.md) · [docs/RESPALDOS.md](docs/RESPALDOS.md) | VPS, respaldos y restauración |
| [docs/IMPORTACION_EXCEL.md](docs/IMPORTACION_EXCEL.md) | Especificación del importador |
| [docs/SEGURIDAD.md](docs/SEGURIDAD.md) · [SECURITY.md](SECURITY.md) | Controles y reporte de vulnerabilidades |
| [docs/PRUEBAS.md](docs/PRUEBAS.md) · [docs/AUDITORIA.md](docs/AUDITORIA.md) | Pruebas y auditoría técnica |
| [docs/GUIA_GIT.md](docs/GUIA_GIT.md) · [docs/EQUIPO.md](docs/EQUIPO.md) · [CONTRIBUTING.md](CONTRIBUTING.md) | Trabajo colaborativo |
| [docs/DEFENSA.md](docs/DEFENSA.md) | Guía de demostración en 17 pasos |
| [docs/INFORME_FINAL.md](docs/INFORME_FINAL.md) · [docs/AVANCE_1.md](docs/AVANCE_1.md) | Informes académicos |
| [docs/ACCESO.md](docs/ACCESO.md) · [docs/ACCESO_ESTUDIANTES.md](docs/ACCESO_ESTUDIANTES.md) | Acceso del personal y de estudiantes |

## Seguridad

Autorización en el servidor y en PostgreSQL (RLS), OTP almacenado como HMAC, cookies HttpOnly, sesiones revocables, auditoría inmutable y CI sin secretos. Nada se expone a Internet en la ejecución local. Para reportar una vulnerabilidad, siga [SECURITY.md](SECURITY.md).

## Autoría

Proyecto del equipo académico de Arquitectura de Computadoras, Ingeniería en Sistemas, UNAH Campus Comayagua. Las contribuciones de código registradas en Git se detallan en el [Manual, capítulo 2](docs/MANUAL_CONTINUIDAD.md#capítulo-2-historia-y-evolución-del-desarrollo).

El logotipo de la UNAH es propiedad de la Universidad Nacional Autónoma de Honduras y no se incluye en este repositorio.

**Licencia:** no se ha definido una licencia de uso. Que el repositorio sea público no concede permisos de reutilización.
