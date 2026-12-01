# LabControl

**Sistema de Gestión de Laboratorios**
Ingeniería en Sistemas — UNAH Comayagua

Sistema web de inventario, gestión y monitoreo de hardware para el laboratorio de Ingeniería en Sistemas de la UNAH Comayagua. Proyecto académico de la asignatura Arquitectura de Computadoras, diseñado para permanecer instalado y en uso en el laboratorio.

> Estado: **Avance 1** — base de datos, Módulo 1 (registro de equipos y componentes) y Módulo 2 (captura automática de hardware) implementados y comprobados. Ver [docs/AVANCE_1.md](docs/AVANCE_1.md).

## Funcionalidades

| Área | Estado |
| --- | --- |
| Base de datos PostgreSQL con migraciones, seed idempotente y Row Level Security | Completado |
| Módulo 1: registro, consulta, edición, búsqueda y filtros de equipos; componentes, asociación, sustitución e historial | Completado |
| Módulo 2: script PowerShell/CIM, endpoint con autorización temporal, importación JSON, historial de capturas | Completado |
| Acceso sin contraseña: correo docente `@unah.edu.hn` + OTP + JWT en cookie HttpOnly | Completado (correo en buzón local) |
| Mapa interactivo SVG, entrada/salida, uso de estaciones, reporte de fallas | Completado |
| Administración: autorizar, revocar, roles, auditoría, QR imprimible | Completado |

## Tecnologías

Next.js 16 (App Router) · React 19 · TypeScript estricto · Tailwind CSS 4 · Prisma 7 · PostgreSQL 17 · Zod · jose (JWT) · Nodemailer · Lucide · PowerShell + CIM · Docker Compose.

Arquitectura monolítica modular, sin servicios externos de pago. Detalles en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Requisitos

- Windows 10/11 con PowerShell 5.1 o superior
- Node.js 20.9 o superior (probado con 26.13.1)
- Docker Desktop con WSL 2
- Git

## Instalación

```powershell
git clone https://github.com/<usuario>/labcontrol.git C:\LabControl
cd C:\LabControl
npm.cmd install
npm.cmd run entorno       # genera .env con secretos aleatorios
npm.cmd run db:up         # PostgreSQL 17 + buzón local Mailpit
npm.cmd run db:migrate    # aplica migraciones (incluye RLS)
npm.cmd run db:seed       # datos sintéticos de demostración (idempotente)
npm.cmd run dev
```

> En PowerShell con la política de ejecución predeterminada, use `npm.cmd` en lugar de `npm`.

Abrir <http://localhost:3000>.

### Acceso local de demostración

1. Ingresar `jefatura.demo@unah.edu.hn` (administrador) o `ingeniero.demo@unah.edu.hn` (ingeniero).
2. Abrir el buzón local de pruebas <http://localhost:8025> y copiar el código de 6 dígitos.
3. Verificar el código. No existen contraseñas.

Los correos **no se envían a Internet** en desarrollo: Mailpit los retiene localmente.

## Inicio y detención

```powershell
npm.cmd run db:up      # iniciar servicios
npm.cmd run dev        # iniciar la aplicación (Ctrl+C para detener)
npm.cmd run db:down    # detener servicios (los datos persisten en el volumen labcontrol_pgdata)
```

Producción local: `npm.cmd run build` y `npm.cmd start`.

## Captura de hardware

En la computadora que se desea inventariar (no en el servidor):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\capturar-hardware.ps1 -Servidor http://<servidor>:3000 -Token <autorización>
```

La autorización temporal se genera en la ficha técnica de la estación (**Iniciar captura**). Sin `-Servidor` el script solo genera el JSON, que puede importarse desde la ficha. Ver [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md#módulo-2).

## Pruebas

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test:rls     # políticas RLS con el rol real de ejecución
npm.cmd run test:flujo   # requiere la aplicación en ejecución
npm.cmd run build
```

Resultados en [docs/PRUEBAS.md](docs/PRUEBAS.md).

## Documentación

- [Entorno de desarrollo](docs/ENTORNO.md)
- [Arquitectura](docs/ARQUITECTURA.md)
- [Modelo de datos](docs/MODELO_DATOS.md)
- [Requerimientos](docs/REQUERIMIENTOS.md)
- [Avance 1](docs/AVANCE_1.md)
- [Pruebas](docs/PRUEBAS.md)
- [Seguridad](docs/SEGURIDAD.md)
- [Pendientes](docs/PENDIENTES.md)

## Autoría

Proyecto del equipo académico de Arquitectura de Computadoras, Ingeniería en Sistemas, UNAH Comayagua (cinco integrantes). Iniciativa, arquitectura y desarrollo técnico principal: Dorian Alberto Sobalvarro Mejía.

El logotipo de la UNAH es propiedad de la Universidad Nacional Autónoma de Honduras y no se incluye en este repositorio; debe colocarse en `public/brand/` desde una fuente institucional autorizada.
