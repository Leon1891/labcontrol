# LabControl

**Sistema de inventario y control de utilización de laboratorios**
Ingeniería en Sistemas — UNAH Comayagua

[![CI](https://github.com/Leon1891/labcontrol/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/Leon1891/labcontrol/actions/workflows/ci.yml)

LabControl es una aplicación web para inventariar las computadoras y componentes del laboratorio de Ingeniería en Sistemas, mostrar en un mapa qué estaciones están libres, ocupadas o fuera de servicio, y registrar quién usa cada equipo, cuándo y durante cuánto tiempo.

> **Proyecto académico en desarrollo.** Pertenece a la asignatura Arquitectura de Computadoras. **No** es un sistema oficial ni está desplegado por la UNAH. Los datos que se ven en el repositorio y en las capturas son **sintéticos** (`DEMO-…`).

## Problema que resuelve

El control del laboratorio se lleva hoy en hojas de cálculo y de forma manual. Eso dificulta saber qué equipos y componentes existen y dónde están, qué computadoras están disponibles, quién las usó y qué fallas siguen pendientes.

**Objetivo general:** ofrecer una herramienta web ligera, segura y fácil de mantener, instalada en el VPS del laboratorio, que centralice el inventario físico y el control de utilización, con acceso mediante correo institucional y QR.

## Capturas (datos sintéticos)

| Mapa del laboratorio | Inicio | Móvil |
| --- | --- | --- |
| ![Mapa](docs/capturas/mapa.png) | ![Inicio](docs/capturas/inicio.png) | ![Mapa en móvil](docs/capturas/mapa-movil.png) |

## Estado del proyecto

Avance global estimado: **≈ 60 %** (método y detalle en [docs/AUDITORIA.md](docs/AUDITORIA.md#7-evaluación-real-del-avance)).

| Área | Estado |
| --- | --- |
| Base de datos PostgreSQL con migraciones, RLS y seed sintético | ✅ Implementada y probada (`test:rls` 28/28) |
| Estaciones: registro, edición, búsqueda, filtros, ficha técnica | ✅ Implementada |
| Componentes: registro, asociación, sustitución, historial | 🟡 Parcial: faltan edición, cambio de estado y filtros |
| Captura automática de hardware (PowerShell + CIM) | ✅ Implementada |
| Acceso docente `@unah.edu.hn` con código OTP, JWT y sesiones revocables | ✅ Implementado (correo en buzón local de pruebas) |
| Roles ADMINISTRADOR e INGENIERO, administración de accesos | ✅ Implementado |
| Mapa interactivo SVG con disponibilidad | ✅ Implementado con actualización automática cada 20 s; distribución provisional |
| Entrada, uso y salida de estaciones (sin doble asignación) | ✅ Implementado por rol: estudiante una estación, cierre por el personal con motivo y cierre automático |
| Incidentes | 🟡 Reportar y resolver; falta el seguimiento completo |
| Acceso de estudiantes mediante QR | ✅ Implementado: QR rotativo, correo `@unah.hn`, OTP y restricción opcional de red |
| Importación del inventario desde Excel | ⏳ Pendiente (el Excel definitivo aún no está disponible) |
| Historial con filtros y reportes administrativos | ✅ Implementado (filtros, paginación, reportes de uso y CSV) |
| Despliegue en el VPS del laboratorio | ⏳ Documentado, no ejecutado |

El trabajo pendiente se gestiona en [GitHub Issues](https://github.com/Leon1891/labcontrol/issues).

## Funcionalidades

- **Inventario:** estaciones identificadas por código lógico, código patrimonial, número de serie y número de caja (campos distintos); componentes (CPU, monitor, teclado, mouse, cables, accesorios) con historial de asignación.
- **Captura de hardware:** un script de solo lectura obtiene procesador, RAM, discos, GPU, placa y sistema operativo, y los envía con una autorización temporal de un solo uso.
- **Laboratorio:** mapa del aula con estados (disponible, ocupada, con falla, mantenimiento), entrada y salida, selección de estaciones y reporte de fallas.
- **Estudiantes:** entrada con el QR rotativo del laboratorio y correo `@unah.hn`; una estación a la vez.
- **Historial y reportes:** filtros por fecha, estación, persona y rol; horas de uso y ocupación por franja; exportación CSV.
- **Accesos:** sin contraseñas. Código de verificación por correo institucional, sesiones revocables al instante y autorización por rol en el servidor y en la base de datos.
- **Auditoría:** registro inmutable de las acciones relevantes.

## Tecnologías

Next.js 16 (App Router) · React 19 · TypeScript estricto · Tailwind CSS 4 · Prisma 7 · PostgreSQL 17 · Zod · jose (JWT) · Nodemailer · Lucide · Vitest · PowerShell + CIM · Docker Compose · GitHub Actions.

## Arquitectura

Monolito modular, sin servicios externos de pago:

```
Navegador ──HTTPS──► Next.js 16 (Server Components + Server Actions + proxy.ts)
                          │  conContexto(): rol sin privilegios + contexto RLS por transacción
                          ▼
                    PostgreSQL 17 (Row Level Security forzado)   ·   SMTP (Mailpit en desarrollo)
```

Detalle en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md), [docs/MODELO_DATOS.md](docs/MODELO_DATOS.md) y [docs/CONTRATOS.md](docs/CONTRATOS.md).

## Requisitos

- Windows 10/11 (también funciona en Linux y macOS)
- Node.js 24 LTS (mínimo 20.9) y npm
- Docker Desktop (WSL 2 en Windows)
- Git

## Instalación y ejecución local

Guía completa para Windows: [docs/INSTALACION_WINDOWS.md](docs/INSTALACION_WINDOWS.md).

```powershell
git clone https://github.com/Leon1891/labcontrol.git
cd labcontrol
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\preparar-entorno.ps1
npm.cmd run dev
```

El script genera un `.env` con secretos aleatorios, instala las dependencias (`npm ci`), levanta PostgreSQL y el buzón Mailpit con Docker, aplica las migraciones, carga los datos sintéticos y ejecuta las pruebas rápidas.

- Aplicación: <http://localhost:3000>
- Buzón de pruebas (los códigos de acceso llegan aquí, no a Internet): <http://localhost:8025>
- Usuarios de demostración: `jefatura.demo@unah.edu.hn` (administrador), `ingeniero.demo@unah.edu.hn` (ingeniero)

> En PowerShell con la política de ejecución predeterminada, use `npm.cmd` en lugar de `npm`.

### Configuración

Todas las variables están en [`.env.example`](.env.example) con valores de ejemplo. El archivo `.env` real **nunca** se versiona.

### Base de datos

| Comando | Acción |
| --- | --- |
| `npm.cmd run db:up` / `db:down` | Iniciar / detener PostgreSQL y Mailpit |
| `npm.cmd run db:migrate` | Aplicar migraciones |
| `npm.cmd run db:seed` | Datos sintéticos (idempotente) |
| `npm.cmd run db:studio` | Explorar los datos |
| `npm.cmd run db:validate` | Validar el esquema Prisma |

## Pruebas y compilación

```powershell
npm.cmd run typecheck    # TypeScript
npm.cmd run lint         # ESLint
npm.cmd test             # pruebas unitarias (Vitest)
npm.cmd run test:rls     # políticas Row Level Security contra PostgreSQL
npm.cmd run test:concurrencia  # dos usos simultáneos del mismo estudiante (solo uno gana)
npm.cmd run test:flujo   # rutas y protecciones HTTP (requiere la aplicación en ejecución)
npm.cmd run build        # compilación de producción
```

GitHub Actions ejecuta todas estas verificaciones en cada Pull Request hacia `develop` y `main`.

## Estructura

```
.github/              CI, plantillas de PR e Issues, CODEOWNERS
docker/postgres/      creación de roles de base de datos
docs/                 arquitectura, contratos, guías, auditoría, despliegue
prisma/               esquema, migraciones (incluye RLS) y seed
scripts/              captura de hardware, preparación del entorno, pruebas de integración
src/app/              páginas, Server Actions y rutas API
src/components/       componentes de interfaz compartidos
src/lib/              autenticación, base de datos, validaciones y servicios
tests/unit/           pruebas unitarias
```

## Organización y colaboración

```
main ← develop ← feat/inventario-laboratorio   (Colaboradora 1)
               ← feat/accesos-control-uso      (Colaboradora 2)
```

- `main`: versiones estables, solo mediante PR desde `develop` aprobado por el propietario.
- `develop`: integración, mediante PR con revisión cruzada y CI en verde.
- Commits en formato [Conventional Commits](https://www.conventionalcommits.org/es/) (`feat(inventario): …`).
- Procedimiento completo: [CONTRIBUTING.md](CONTRIBUTING.md), [docs/GUIA_GIT.md](docs/GUIA_GIT.md), [docs/EQUIPO.md](docs/EQUIPO.md). Los asistentes de IA siguen [AGENTS.md](AGENTS.md).

## Documentación

| Documento | Contenido |
| --- | --- |
| [docs/AUDITORIA.md](docs/AUDITORIA.md) | Auditoría técnica y de seguridad, evaluación del avance |
| [docs/CONTRATOS.md](docs/CONTRATOS.md) | Arquitectura compartida, permisos, estados, contratos de integración |
| [docs/EQUIPO.md](docs/EQUIPO.md) | Ramas, protecciones y responsabilidades |
| [docs/PLAN_TRABAJO.md](docs/PLAN_TRABAJO.md) | Etapas, tareas y definición de terminado |
| [docs/INSTALACION_WINDOWS.md](docs/INSTALACION_WINDOWS.md) | Preparación de la computadora |
| [docs/GUIA_GIT.md](docs/GUIA_GIT.md) | Git y GitHub paso a paso |
| [docs/IMPORTACION_EXCEL.md](docs/IMPORTACION_EXCEL.md) | Especificación del importador |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) · [docs/MODELO_DATOS.md](docs/MODELO_DATOS.md) | Diseño técnico |
| [docs/SEGURIDAD.md](docs/SEGURIDAD.md) · [SECURITY.md](SECURITY.md) | Controles y reporte de vulnerabilidades |
| [docs/DESPLIEGUE_VPS.md](docs/DESPLIEGUE_VPS.md) · [docs/RESPALDOS.md](docs/RESPALDOS.md) | Producción, respaldos y restauración |
| [docs/ACCESO.md](docs/ACCESO.md) · [docs/PRUEBAS.md](docs/PRUEBAS.md) · [docs/AVANCE_1.md](docs/AVANCE_1.md) | Avance 1 |
| [docs/ACCESO_ESTUDIANTES.md](docs/ACCESO_ESTUDIANTES.md) | Guía de una página para estudiantes |

## Seguridad

Repositorio público: no contiene credenciales, el inventario institucional ni datos personales. Autorización en el servidor y en PostgreSQL (RLS), OTP almacenado como HMAC, cookies HttpOnly, auditoría inmutable y CI sin secretos. Para reportar una vulnerabilidad, siga [SECURITY.md](SECURITY.md).

## Despliegue

Previsto en el VPS del laboratorio con Node.js, PostgreSQL, systemd y Nginx con HTTPS. La guía está en [docs/DESPLIEGUE_VPS.md](docs/DESPLIEGUE_VPS.md). **Aún no se ha desplegado.**

## Autoría

Proyecto desarrollado por el equipo académico de Arquitectura de Computadoras, Ingeniería en Sistemas, UNAH Comayagua.

El logotipo de la UNAH es propiedad de la Universidad Nacional Autónoma de Honduras y no se incluye en este repositorio.

**Licencia:** no se ha definido una licencia de uso. Que el repositorio sea público no concede permisos de reutilización.
