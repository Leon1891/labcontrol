# Manual de Continuidad, Instalación, Administración y Desarrollo — LabControl UNAH

**Versión del sistema:** 1.1.0 (etiqueta `v1.1.0` del repositorio)
**Fecha del manual:** 9 de diciembre de 2026
**Asignatura:** Arquitectura de Computadoras — Ingeniería en Sistemas, UNAH Campus Comayagua
**Repositorio:** <https://github.com/Leon1891/labcontrol>

> **A quién está dirigido.** A los estudiantes de Arquitectura de Computadoras de los próximos períodos que reciban la responsabilidad de continuar LabControl, y al personal del laboratorio que lo administre. Está escrito para alguien que **nunca** ha visto el código. Todo lo que aquí se describe corresponde al código, los archivos y los comandos reales de la versión 1.1.0.

> **Sobre las figuras.** En la versión PDF y Word de la carpeta de entrega, las referencias «Figura» muestran capturas reales de la interfaz. En el repositorio público solo aparecen los diagramas: las capturas contienen códigos del inventario institucional y no se publican.

---

## Contenido

1. Presentación del proyecto
2. Historia y evolución del desarrollo
3. Tecnologías utilizadas
4. Requisitos para comenzar
5. Instalación desde cero
6. Estructura del código fuente
7. Arquitectura y funcionamiento interno
8. Base de datos
9. Administración del inventario
10. Administración del laboratorio
11. Git y trabajo colaborativo
12. Pruebas y mantenimiento
13. Respaldos y recuperación
14. Despliegue futuro en el VPS universitario
15. Cómo desarrollar nuevas funcionalidades
16. Trabajo pendiente para próximos períodos
17. Protocolo de transferencia entre períodos académicos
18. Solución de problemas frecuentes
19. Glosario técnico
20. Responsabilidad institucional

---

## Capítulo 1. Presentación del proyecto

### 1.1 Nombre

**LabControl UNAH — Sistema de Gestión de Laboratorios.** Sistema web de inventario, mapa y control de utilización del laboratorio de Ingeniería en Sistemas de la UNAH Campus Comayagua.

### 1.2 Contexto académico

LabControl nació como proyecto de la asignatura **Arquitectura de Computadoras** (Ingeniería en Sistemas, UNAH Campus Comayagua, docente Elías Flores), en el período que terminó en diciembre de 2026. El equipo que figura en el informe del proyecto está formado por Ashley L. Maradiaga, Axel J. Alcerro, Dorian A. Sobalvarro, Dinora R. Padilla y Lizzy J. Cáceres. Las contribuciones de código registradas en el repositorio se detallan en el capítulo 2.

### 1.3 Problema que busca resolver

Antes de LabControl, el control del laboratorio se llevaba en hojas de cálculo y de forma manual. Eso hacía difícil responder preguntas básicas:

- ¿Qué computadoras y componentes existen y con qué código de inventario?
- ¿Qué computadora está libre, ocupada o fuera de servicio en este momento?
- ¿Quién usó un equipo, cuándo y durante cuánto tiempo?
- ¿Qué fallas se reportaron y cuáles siguen sin resolver?
- ¿Qué parte del inventario físico aún no está registrada o verificada?

### 1.4 Justificación

El laboratorio es un recurso compartido por docentes y estudiantes. Sin un registro confiable se pierden componentes, se repiten reportes de fallas y no hay evidencia de uso para justificar mantenimiento o compras. Un sistema sencillo, local y sin costos de licencia resuelve el problema con la infraestructura que ya tiene la carrera.

### 1.5 Objetivo general

Ofrecer una herramienta web ligera, segura y fácil de mantener que centralice el **inventario físico** y el **control de utilización** del laboratorio, con acceso mediante correo institucional y código QR, preparada para funcionar en una computadora local y, más adelante, en el VPS de la universidad.

### 1.6 Objetivos específicos

1. Registrar cada computadora y sus componentes (CPU, monitor, teclado, mouse, cable de alimentación, cables adicionales) con sus códigos reales de inventario.
2. Distinguir los códigos **pendientes de registrar** y **pendientes de verificación**, y permitir completarlos desde la interfaz.
3. Mostrar un mapa interactivo con el estado de cada estación y permitir reubicar equipos sin perder su identidad ni su historial.
4. Registrar el ingreso, el uso y la salida de cada computadora, con fecha, hora, usuario y duración.
5. Registrar fallas, su seguimiento, su resolución y el historial de mantenimiento.
6. Proteger el acceso por roles (administrador, ingeniero/docente, estudiante) en el servidor **y** en la base de datos.
7. Dejar documentación, respaldos y procedimientos para que otros estudiantes continúen el proyecto.

### 1.7 Alcance

**Incluido en la versión 1.1.0:** inventario de equipos, componentes y mobiliario (sillas); importación del Excel institucional y de `Monitores.xlsx`; panel de inventario pendiente; mapa con editor de distribución; equipos de prácticas en un área separada; control de uso por rol; historial y reportes con exportación CSV; incidencias con línea de tiempo y mantenimiento; captura automática de hardware con PowerShell; acceso sin contraseña mediante código de un solo uso; acceso de estudiantes por QR; auditoría; respaldos; lanzador de escritorio para Windows.

**Fuera del alcance actual:** despliegue en el VPS (documentado, no ejecutado), correo institucional real, inventario de otros laboratorios, préstamo de equipos fuera del aula.

### 1.8 Beneficiarios

- **Jefatura del departamento y encargado del laboratorio:** inventario confiable, evidencia de uso y control de fallas.
- **Ingenieros y docentes:** saber qué equipos están disponibles y reportar fallas en segundos.
- **Estudiantes:** acceso ordenado a las computadoras mediante QR.
- **Futuros estudiantes de la asignatura:** un proyecto real, documentado y con pruebas, sobre el cual aprender arquitectura de sistemas.

### 1.9 Importancia institucional

LabControl convierte un proceso manual en un registro trazable: cada cambio de inventario, cada reubicación y cada uso quedan auditados con usuario y fecha. Además es un proyecto **continuo**: cada período puede mejorarlo sin empezar de cero.

### 1.10 Estado actual del sistema (9 de diciembre de 2026)

| Aspecto | Estado |
| --- | --- |
| Software | Todas las funciones previstas implementadas y probadas. Avance estimado **95 %**: lo que falta es infraestructura institucional (VPS, dominio, HTTPS, correo institucional). |
| Inventario físico | 23 equipos (19 del laboratorio y 4 de prácticas), 188 componentes, 21 sillas. **134 componentes confirmados, 17 pendientes de registrar y 37 pendientes de verificación: 71,3 % del inventario confirmado.** 7 de 23 equipos con inventario completo. |
| Monitores | 23 de 23 con código: 19 de `Monitores.xlsx` (Dell P2725H, G-16032 a G-16014) y 4 del Excel institucional. |
| Mapa | 24 posiciones físicas (20 del laboratorio y 4 de prácticas). **Ninguna computadora está ubicada todavía**: su posición física debe confirmarse en el aula. El registro de uso exige que la computadora esté ubicada. |
| Uso, incidencias y mantenimientos | 0 registros reales (no se inventan). |
| Usuarios | 1 administrador (cuenta temporal de presentación). |
| Datos ficticios en la base real | 0 (14 controles automáticos en 0). |
| Ejecución | Local, en Windows, con Docker. VPS pendiente de credenciales. |

> **Inventario incompleto ≠ sistema incompleto.** El 71,3 % mide cuántos códigos físicos se han confirmado en el aula; no mide el software. El sistema ya permite completar el 28,7 % restante desde la interfaz.

---

## Capítulo 2. Historia y evolución del desarrollo

Fuente: historial de commits y Pull Requests (PR) del repositorio `Leon1891/labcontrol` y documentación de `docs/`. Las fechas son las de los commits.

### 2.1 Cómo comenzó (30 de noviembre de 2026)

El primer avance (PR #1, «Avance 1») se integró el 30 de noviembre. Incluyó:

- El proyecto Next.js 16 con TypeScript estricto y Tailwind CSS.
- La base de datos PostgreSQL con migraciones, **Row Level Security (RLS)** y un seed idempotente.
- El acceso docente con correo `@unah.edu.hn`, código de un solo uso (OTP), JWT y sesiones revocables.
- La identidad visual, la navegación y el panel principal.
- El **Módulo 1** (registro de equipos y componentes) y el **Módulo 2** (captura automática de hardware con PowerShell y CIM).
- Un primer mapa, el uso de estaciones, el historial, la administración y las pruebas funcionales.

En ese momento la base usaba datos **sintéticos** con prefijo `DEMO-`, porque el Excel institucional aún no estaba disponible.

### 2.2 Decisiones principales

| Decisión | Motivo |
| --- | --- |
| Un solo proyecto Next.js (monolito modular) | Un solo despliegue y mantenimiento sencillo para un equipo estudiantil. |
| PostgreSQL con RLS además de los permisos del servidor | Defensa en profundidad: un error en el código no expone ni modifica datos indebidos. |
| Acceso sin contraseñas (OTP por correo) | No hay contraseñas que guardar, filtrar u olvidar. |
| Docker solo para servicios (PostgreSQL y Mailpit) | Misma versión de base de datos en cualquier computadora, sin instalar PostgreSQL a mano. |
| Ubicación física separada de la identidad del equipo | La distribución del aula puede cambiar sin perder inventario, incidencias ni historial. |
| Ningún dato inventado en la base real | El sistema debe reflejar el laboratorio, no una demostración. |

### 2.3 Trabajo colaborativo (3 al 8 de diciembre)

El 3 de diciembre se prepararon la integración continua (GitHub Actions), las protecciones del repositorio, las guías de Git e instalación y los contratos de integración. Ese mismo día las colaboradoras aceptaron la invitación (PR #33). Cada una trabajó en una rama propia:

| Integrante (cuenta) | Aportes integrados | PR |
| --- | --- | --- |
| **Lizzy Cáceres** (`lizzy2811`) | Rol ESTUDIANTE y dominios por rol; matriz de permisos en servidor y RLS; mapa con actualización periódica; flujo QR de estudiantes; QR rotativo y restricción de red; CSP; control de uso por rol; cierre automático; historial con filtros y CSV; reportes de uso; correo seguro. Revisión posterior: creación de la cuenta del estudiante al verificar el código. | #34 (4/12), #39 (7–8/12) |
| **Dinora** (`Dinora965`) | Edición, cambio de estado, búsqueda y filtros de componentes; ciclo completo de incidencias con línea de tiempo (INV-07). | #35 y #37 (4–5/12), #40 (8/12) |
| **Dorian Sobalvarro** (`Leon1891`) | Propietario del repositorio. Arquitectura, base de datos y RLS; Avance 1; mapa dinámico y editor de distribución; importador del inventario y de monitores; inventario pendiente; lanzador local; respaldos; integración de las ramas y documentación. | #1, #38, #41–#43 |

Ashley L. Maradiaga y Axel J. Alcerro figuran como integrantes del equipo en el informe del proyecto. El historial del repositorio no registra commits a su nombre.

Las integraciones se hicieron con **merge commits** para conservar la autoría de cada persona: en el historial de `main` siguen apareciendo los commits originales de Lizzy y Dinora.

### 2.4 Desarrollo de la interfaz

- **30/11:** identidad visual institucional, navegación lateral y panel principal.
- **4/12:** mapa con actualización periódica y estados diferenciados (Lizzy).
- **5/12:** logotipo de Ingeniería en Sistemas Computacionales y editor de distribución con arrastrar, tocar e intercambiar, adaptado a teléfono (barra inferior).
- **8/12:** panel de inventario pendiente, estado operativo y franja «Entorno de PRUEBAS» en la demostración.

### 2.5 Desarrollo del inventario

1. **30/11:** registro manual de equipos y componentes, y captura automática de hardware.
2. **4–5/12:** edición, estados, búsqueda y filtros de componentes (Dinora).
3. **5/12:** importador del Excel institucional con vista previa e idempotencia; equipos de prácticas; mobiliario (sillas).
4. **8/12:** estados «Pendiente de registrar» y «Pendiente de verificación»; integración de los 19 monitores de `Monitores.xlsx`; panel de seguimiento; eliminación de todos los datos de demostración de la base real.

### 2.6 Integración del mapa

El 5 de diciembre el mapa pasó de coordenadas fijas por estación a un **modelo de posiciones físicas**. Las tablas `areas`, `posiciones` y `ubicaciones_estaciones` sustituyeron a las coordenadas, y se agregaron el editor de distribución con guardado atómico y control de concurrencia, y el historial de ubicaciones. Desde entonces la posición es independiente de la identidad del equipo.

### 2.7 Base de datos, autenticación y roles

- **Base de datos:** 17 migraciones entre el 1 y el 9 de diciembre (lista en el capítulo 8).
- **Autenticación:** OTP + JWT desde el Avance 1. Los roles ADMINISTRADOR e INGENIERO existen desde el inicio; ESTUDIANTE se agregó el 3/12 (Lizzy).
- **Cuenta de presentación** (9/12): una única cuenta temporal de administrador con correo personal, marcada en la base, mientras no exista el correo institucional.

### 2.8 Evolución hasta la versión entregada

| Versión | Fecha | Contenido |
| --- | --- | --- |
| Avance 1 | 30/11/2026 | Base, acceso, módulos 1 y 2, mapa inicial |
| 1.0.0 | 8/12/2026 | Entrega final: inventario real, mapa dinámico, integración del equipo (PR #41) |
| 1.0.1 | 8/12/2026 | Asignar la captura de hardware al equipo (PR #43) |
| **1.1.0** | **9/12/2026** | **Continuidad académica: este manual, guía rápida, diagramas actualizados, lanzador robusto ante puertos ocupados, prueba de escenarios repetible** |

El detalle está en [CHANGELOG.md](../CHANGELOG.md).

---

## Capítulo 3. Tecnologías utilizadas

![Figura 3.1 — Arquitectura de LabControl](diagramas/arquitectura.svg)

### 3.1 Resumen

| Tecnología | Versión en la entrega | Qué es | Para qué la usamos | Dónde está |
| --- | --- | --- | --- | --- |
| **Node.js** | 26.13.1 (mínimo 20.9; se recomienda la LTS vigente) | Entorno para ejecutar JavaScript fuera del navegador | Ejecuta el servidor de Next.js y los scripts | `package.json` → `engines` |
| **npm** | 11.20.0 | Gestor de paquetes de Node.js | Instala dependencias exactas (`package-lock.json`) y ejecuta los scripts | `package.json` → `scripts` |
| **Next.js** | 16.4.6 | Framework web sobre React (App Router) | Páginas, Server Actions, rutas API y compilación de producción | `src/app/`, `next.config.ts`, `src/proxy.ts` |
| **React** | 19.3.0 | Biblioteca de interfaces | Componentes de la interfaz | `src/app/**/*.tsx`, `src/components/` |
| **TypeScript** | 5.9.3 (modo estricto) | JavaScript con tipos | Detecta errores antes de ejecutar | `tsconfig.json`, todo `src/` |
| **Tailwind CSS** | 4.3.3 | CSS por clases utilitarias | Estilos y diseño adaptable | `src/app/globals.css` |
| **Prisma** | 7.10.1 (+ `@prisma/adapter-pg`) | ORM: mapea tablas a objetos tipados | Consultas, migraciones y seed | `prisma/`, `prisma.config.ts`, `src/lib/db.ts`, `src/generated/` |
| **PostgreSQL** | 17 (imagen `postgres:17-alpine`) | Base de datos relacional | Fuente única de verdad, RLS, triggers | `docker-compose.yml`, `docker/postgres/`, `prisma/migrations/` |
| **Docker Desktop / Compose** | 29.9.3 | Contenedores | Ejecuta PostgreSQL y Mailpit igual en cualquier PC | `docker-compose.yml` |
| **Mailpit** | 1.27 | Buzón SMTP local de pruebas | Recibe los códigos de acceso sin enviarlos a Internet | `docker-compose.yml` (servicio `mail`), `src/lib/mail.ts` |
| **Zod** | 4.6.7 | Validación de datos | Valida formularios y la API en el servidor | `src/app/acciones/*.ts`, `src/lib/hardware.ts` |
| **jose** | 6.2.19 | JWT | Firma y verifica los tokens de sesión | `src/lib/auth/jwt.ts` |
| **Nodemailer** | 10.6.2 | Envío de correo SMTP | Envía los códigos de acceso | `src/lib/mail.ts`, `src/lib/plantilla-correo.ts` |
| **qrcode** | 1.5.4 | Generador de QR | QR de acceso de estudiantes | `src/lib/qr.ts`, `src/app/qr/` |
| **Lucide** | (dependencia `lucide-react`) | Iconos | Iconografía de la interfaz | componentes `.tsx` |
| **Vitest** | 4.1.12 | Pruebas unitarias | 147 pruebas en 14 archivos | `tests/unit/`, `vitest.config.mts` |
| **tsx** | 4.23.15 | Ejecuta TypeScript directamente | Scripts de importación, pruebas de integración, seed | `scripts/*.ts`, `prisma/seed.ts` |
| **ESLint** | 9.39.5 | Analizador de código | Estilo y errores comunes | `eslint.config.mjs` |
| **PowerShell** | 5.1 (Windows) | Consola y scripts de Windows | Lanzador, detención, respaldos, captura de hardware | `scripts/*.ps1` |
| **Git / GitHub** | Git 2.56.1 | Control de versiones | Historial, ramas, PR, CI | `.github/` |
| **GitHub Actions** | — | Integración continua | Lint, tipos, pruebas, RLS y compilación en cada PR | `.github/workflows/ci.yml` |

### 3.2 Cómo se relacionan

1. El **navegador** pide una página a **Next.js**. Antes de responder, `src/proxy.ts` revisa si hay una sesión (cookie con **JWT** firmado con **jose**).
2. La página es un **Server Component de React** que consulta la base mediante **Prisma**, siempre dentro de `conContexto()` (`src/lib/db.ts`). Esa función abre una transacción e informa a **PostgreSQL** qué usuario consulta. PostgreSQL aplica las políticas **RLS** según su rol.
3. Cuando el usuario envía un formulario, se ejecuta una **Server Action** (`src/app/acciones/`). La acción valida con **Zod**, comprueba el rol y escribe en la base, otra vez dentro de `conContexto()`.
4. Para iniciar sesión, el servidor genera un código, guarda su HMAC y lo envía con **Nodemailer** a **Mailpit** (local) o a un SMTP institucional (VPS).
5. **Docker** solo ejecuta PostgreSQL y Mailpit. La aplicación corre directamente con Node.js en Windows.
6. Los **scripts PowerShell** automatizan el inicio, la detención y los respaldos. **GitHub Actions** repite las pruebas en cada PR.

### 3.3 Por qué no se usan otras herramientas

- **No hay** librería de componentes visuales (como shadcn/ui o MUI): Tailwind basta y evita dependencias.
- **No hay** biblioteca de gráficos para el mapa: es un SVG propio (`src/app/(portal)/laboratorio/plano.tsx`).
- **No hay** servicios de pago ni en la nube: todo funciona sin conexión a Internet, salvo la instalación inicial de dependencias.

---

## Capítulo 4. Requisitos para comenzar

### 4.1 Hardware

| Recurso | Mínimo | Recomendado |
| --- | --- | --- |
| Procesador | 64 bits, 4 núcleos | 4 núcleos o más |
| Memoria RAM | 8 GB (Docker Desktop consume 2–3 GB) | 16 GB |
| Disco libre | 10 GB (dependencias ≈ 1 GB, imágenes Docker, compilación) | 20 GB |
| Red | Internet solo para instalar; red local (Wi-Fi) para usar el QR desde teléfonos | — |

### 4.2 Sistema operativo

- **Windows 10 (22H2) u 11** de 64 bits: es el entorno en el que se entrega y se probó, con los accesos directos.
- Linux y macOS también funcionan con los comandos `npm`, pero los scripts `.ps1` del escritorio son para Windows.
- Docker Desktop en Windows requiere **WSL 2** y la virtualización activada en la BIOS.

### 4.3 Software necesario

| Programa | Versión probada en la entrega | ¿Obligatorio? | Instalación sugerida |
| --- | --- | --- | --- |
| Node.js (incluye npm) | 26.13.1 / npm 11.20.0 (mínimo Node 20.9) | **Sí** | `winget install OpenJS.NodeJS.LTS` |
| Docker Desktop | 29.9.3 | **Sí** (base de datos y buzón) | `winget install Docker.DockerDesktop` |
| Git | 2.56.1 | **Sí** para colaborar | `winget install Git.Git` |
| Visual Studio Code | cualquier versión reciente | Recomendado | `winget install Microsoft.VisualStudioCode` |
| GitHub CLI (`gh`) | — | Opcional | `winget install GitHub.cli` |
| Microsoft Edge | el de Windows | Solo para `generar-evidencias.ts` | Ya viene en Windows |

**No es necesario** instalar PostgreSQL ni un servidor de correo: Docker los provee. Tampoco hace falta pnpm ni yarn: el proyecto usa **npm** con `package-lock.json`.

### 4.4 Extensiones recomendadas de Visual Studio Code

Al abrir el proyecto, VS Code las sugiere automáticamente (`.vscode/extensions.json`):

| Extensión | Para qué |
| --- | --- |
| ESLint (`dbaeumer.vscode-eslint`) | Errores de estilo mientras escribe |
| Tailwind CSS IntelliSense (`bradlc.vscode-tailwindcss`) | Autocompletar clases |
| Prisma (`prisma.prisma`) | Resaltado y formato de `schema.prisma` |
| Vitest (`vitest.explorer`) | Ejecutar pruebas desde el editor |
| GitHub Pull Requests (`github.vscode-pull-request-github`) | Revisar PR |
| GitLens (`eamodio.gitlens`) | Ver quién cambió cada línea |
| Docker (`ms-azuretools.vscode-docker`) | Ver contenedores |
| Corrector ortográfico en español | Documentación |

### 4.5 Cuentas

- Una cuenta de **GitHub**, con acceso de escritura al repositorio (capítulo 11).
- Para entrar al sistema: un **correo institucional** autorizado por el administrador, o el registro por QR para estudiantes.

---

## Capítulo 5. Instalación desde cero

Este procedimiento se comprobó el 9 de diciembre de 2026 con una copia limpia del repositorio en una carpeta temporal y una base de datos aislada (resultado en el capítulo 12).

> En PowerShell use **`npm.cmd`** en lugar de `npm`. Con la política de ejecución predeterminada de Windows, `npm` (que es un script `.ps1`) queda bloqueado. `npm.cmd` funciona sin cambiar la política.

### Paso 1. Instalar las herramientas

Abra **PowerShell** (no hace falta que sea como administrador) y ejecute:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Docker.DockerDesktop
winget install Git.Git
winget install Microsoft.VisualStudioCode
```

Reinicie la computadora después de instalar Docker Desktop. Ábralo una vez y espere a que diga **Engine running**. Compruebe las versiones:

```powershell
node -v; npm.cmd -v; git --version; docker --version
```

### Paso 2. Obtener acceso al repositorio

El repositorio `Leon1891/labcontrol` es **público**: cualquiera puede clonarlo. Para **subir cambios** necesita que el propietario o el administrador institucional del repositorio le agregue como colaborador (capítulo 11). Configure su identidad de Git una sola vez:

```powershell
git config --global user.name "Nombre Apellido"
git config --global user.email "su-correo@ejemplo"
```

### Paso 3. Clonar el repositorio

```powershell
cd C:\
git clone https://github.com/Leon1891/labcontrol.git LabControl
cd C:\LabControl
```

`git clone` descarga el código y todo su historial. Puede usar otra carpeta: los scripts no dependen de la ruta.

### Paso 4. Abrir el proyecto en Visual Studio Code

```powershell
code C:\LabControl
```

Acepte instalar las extensiones recomendadas.

### Pasos 5 a 8. Dependencias, variables, base de datos y migraciones (automático)

Un solo script hace todo, en el orden correcto:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\preparar-entorno.ps1
```

| Qué hace | Comando equivalente | Para qué sirve |
| --- | --- | --- |
| Comprueba Git, Node.js y Docker | — | Avisa si falta algo |
| Crea `.env` con **secretos aleatorios** | `scripts\configurar-entorno.ps1` | Contraseñas de la base y claves JWT/OTP únicas para esta computadora. El `.env` **nunca** se sube a Git. |
| Instala dependencias exactas | `npm.cmd ci` | Descarga los paquetes de `package-lock.json` y genera el cliente Prisma (`postinstall`) |
| Inicia PostgreSQL y Mailpit | `docker compose up -d --wait` | Crea los contenedores `labcontrol-db` y `labcontrol-mail` y los roles de base de datos (`docker/postgres/init`) |
| Aplica las migraciones | `npm.cmd run db:migrate` | Crea las 21 tablas, las políticas RLS y los triggers |
| Crea la estructura del laboratorio | `npm.cmd run db:seed` | Laboratorio, áreas y 24 posiciones. **No crea equipos ni usuarios ficticios.** |
| Pruebas rápidas | `npm.cmd run typecheck`, `npm.cmd test` | Confirma que la instalación funciona |

> **Importante:** el `.env` debe existir **antes** de `npm ci`. El paso `postinstall` ejecuta `prisma generate`, que lee `MIGRATION_DATABASE_URL`. Si ejecuta `npm ci` a mano sin `.env`, obtendrá `PrismaConfigEnvError` (capítulo 18).

Para hacerlo a mano, siga exactamente el orden de la tabla.

### Paso 9. Restaurar o importar el inventario autorizado

Elija **una** opción.

**A. Restaurar el respaldo autorizado** (recomendado para continuar con los datos reales). El respaldo `.dump` se entrega en privado, en la carpeta de entrega `02 - Base de datos`; **no** está en GitHub.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\restaurar-labcontrol.ps1 -Archivo <ruta>\labcontrol-<fecha>.dump
```

El script restaura en una base **nueva** (`labcontrol_prueba_restauracion`), verifica el SHA-256 y muestra los conteos. Para convertirla en la base principal, siga el capítulo 13.3.

**B. Importar desde el Excel institucional** (si no hay respaldo):

```powershell
# 1) Copie el Excel a datos-privados\ (carpeta excluida de Git)
npm.cmd run inventario:importar -- datos-privados\<inventario>.xlsx            # vista previa, no modifica nada
npm.cmd run inventario:importar -- datos-privados\<inventario>.xlsx --aplicar  # importa (idempotente)
npm.cmd run inventario:monitores -- datos-privados\Monitores.xlsx              # vista previa de monitores
npm.cmd run inventario:monitores -- datos-privados\Monitores.xlsx --aplicar
```

Repetir la importación **no duplica** registros: cada componente tiene una `clave_importacion` única. Tampoco **sobrescribe** los códigos que ya se completaron desde la interfaz.

### Paso 10. Configurar el acceso administrativo

```powershell
npm.cmd run admin:registrar
```

Pide el correo institucional y el nombre reales del administrador (jefatura o encargado autorizado). No se usa contraseña: al entrar, el código de 6 dígitos llega al buzón local `http://localhost:8025`. El lanzador del escritorio también ofrece este registro si todavía no hay administrador.

### Paso 11. Iniciar el sistema

**Modo de uso (producción local):** cree los accesos directos y use **LabControl UNAH** (paso 13).

**Modo de desarrollo** (recarga automática al editar código):

```powershell
npm.cmd run dev
```

### Paso 12. Comprobar que funciona

1. Abra `http://localhost:3000/api/salud`. Debe responder `{"servicio":"labcontrol","estado":"ok"}`.
2. Abra `http://localhost:3000`, escriba el correo del administrador y copie el código desde `http://localhost:8025`.
3. Revise **Inventario → Pendientes**: los indicadores deben coincidir con la base que restauró o importó.
4. Ejecute `npm.cmd run datos:verificar`: los 14 controles deben dar 0 (sin datos ficticios).

### Paso 13. Crear los accesos directos del escritorio

```powershell
powershell -ExecutionPolicy Bypass -File scripts\crear-accesos-directos.ps1
```

Crea en el escritorio del usuario actual **LabControl UNAH**, **Detener LabControl** y **LabControl - Demostración (datos de prueba)**, con iconos generados a partir del logotipo de la carrera. Los accesos apuntan a la carpeta donde clonó el proyecto: el script no depende de un nombre de usuario ni de una ruta fija. No requiere permisos de administrador.

Lo que hace cada acceso directo se explica en la sección 10.1.

---

## Capítulo 6. Estructura del código fuente

### 6.1 Árbol de carpetas

```
LabControl/
├── .github/                 CI (workflows/ci.yml), plantillas de PR e Issues, CODEOWNERS
├── .vscode/                 extensiones recomendadas
├── docker/postgres/init/    01-roles.sh: crea los roles labcontrol_migrator, labcontrol_app, labcontrol_rls
├── docker-compose.yml       servicios db (PostgreSQL 17) y mail (Mailpit), solo en 127.0.0.1
├── docs/                    documentación (este manual, arquitectura, datos, seguridad, VPS…)
│   └── diagramas/           diagramas SVG (arquitectura, modelo de datos, flujos)
├── prisma/
│   ├── schema.prisma        modelo de datos (21 tablas, enums)
│   ├── migrations/          17 migraciones SQL (incluyen RLS, CHECK y triggers)
│   └── seed.ts              estructura base del laboratorio (sin datos ficticios)
├── prisma.config.ts         configuración de la CLI de Prisma (usa MIGRATION_DATABASE_URL)
├── public/                  archivos estáticos
├── scripts/                 lanzador, detención, respaldos, importadores, pruebas de integración
├── src/
│   ├── proxy.ts             protección de rutas (se ejecuta antes de cada página)
│   ├── app/                 páginas, Server Actions y rutas API (App Router)
│   ├── components/          componentes visuales compartidos
│   ├── generated/           cliente Prisma generado (no se edita; excluido de Git)
│   └── lib/                 lógica de negocio, autenticación, base de datos, servicios
├── tests/
│   ├── unit/                pruebas unitarias (Vitest)
│   └── fixtures/            datos sintéticos versionados para pruebas
├── .env.example             plantilla de configuración (sin secretos)
├── package.json             dependencias y scripts npm
└── CHANGELOG.md, ROADMAP.md, CONTRIBUTING.md, SECURITY.md, README.md
```

Carpetas que **no** están en Git (`.gitignore`): `node_modules/`, `.next/`, `.env`, `datos-privados/` (Excel y respaldos), `capturas/`, `.labcontrol/` (registros del lanzador), `src/generated/`.

### 6.2 Dónde está cada cosa

| Necesito modificar… | Vaya a… |
| --- | --- |
| **Páginas** del portal | `src/app/(portal)/<sección>/page.tsx` (`inventario`, `laboratorio`, `historial`, `incidencias`, `reportes/uso`, `administracion`) |
| Páginas públicas | `src/app/acceso/` (inicio de sesión), `src/app/registro/` (estudiantes), `src/app/qr/` (QR) |
| **Componentes** compartidos | `src/components/` (`navegacion.tsx`, `ui.tsx`, `marca.tsx`, `aviso-entorno.tsx`) |
| **Menú** lateral y barra móvil | `src/components/navegacion.tsx` |
| **Acciones del servidor** (guardar, editar…) | `src/app/acciones/` (`inventario.ts`, `laboratorio.ts`, `distribucion.ts`, `incidencias.ts`, `mobiliario.ts`, `administracion.ts`) |
| **Rutas API** | `src/app/api/` (`salud`, `capturas`, `auth/renovar`) |
| **Configuración** y variables de entorno | `.env.example`, `src/lib/env.ts`, `next.config.ts`, `prisma.config.ts` |
| **Lógica de negocio** | `src/lib/` (`distribucion.ts`, `uso.ts`, `incidencias.ts`, `codigos.ts`, `reportes-uso.ts`, `estado.ts`) |
| **Autenticación** | `src/lib/auth/` (`otp.ts`, `jwt.ts`, `sesion.ts`, `flujo.ts`) y `src/proxy.ts` |
| **Conexión a la base de datos** | `src/lib/db.ts` (`conContexto`) |
| **Mapa** | `src/app/(portal)/laboratorio/` (`plano.tsx`, `mapa.tsx`, `editor-distribucion.tsx`), `src/lib/mapa.ts`, `src/lib/distribucion*.ts` |
| **Inventario** | `src/app/(portal)/inventario/`, `src/lib/consultas/inventario-pendiente.ts`, `src/lib/codigos.ts`, `src/lib/importacion/` |
| **Pruebas** | `tests/unit/*.test.ts` y `scripts/probar-*.ts` |
| **Modelo de datos** | `prisma/schema.prisma` + nueva migración en `prisma/migrations/` |

### 6.3 Archivos más importantes

| Archivo | Responsabilidad |
| --- | --- |
| `src/lib/db.ts` | Crea el cliente Prisma y define `conContexto()`: **toda** consulta pasa por aquí con el usuario actual, para que RLS funcione. |
| `src/lib/auth/sesion.ts` | Guardias: `requerirUsuario`, `requerirAdmin`, `requerirPersonal`, `exigirAdmin`… Úselas al inicio de cada página o acción. |
| `src/lib/auth/flujo.ts` | Flujo común de solicitud y verificación del código (personal y estudiantes). |
| `src/proxy.ts` | Redirige a `/acceso` si no hay sesión y renueva el JWT vencido. |
| `src/app/acciones/inventario.ts` | Registrar y editar equipos y componentes, asignar, retirar, estado operativo, captura de hardware. |
| `src/app/acciones/distribucion.ts` + `src/lib/distribucion-servidor.ts` | Guardar la distribución del mapa en una transacción con control de concurrencia. |
| `src/app/acciones/laboratorio.ts` | Entrada, uso, liberación y cierre de usos ajenos. |
| `src/lib/consultas/inventario-pendiente.ts` | Indicadores del panel de pendientes, calculados siempre desde la base. |
| `src/lib/importacion/*.ts` | Lectura del Excel, análisis, aplicación idempotente e informes. |
| `src/lib/estado.ts` | Estado visual de una computadora (disponible, ocupada, falla, mantenimiento, fuera de servicio). |
| `prisma/schema.prisma` | Modelo de datos. |
| `scripts/iniciar-labcontrol.ps1` | Lanzador del escritorio. |
| `scripts/verificar-datos-reales.ts` | Auditoría de ausencia de datos ficticios (14 controles). |

---

## Capítulo 7. Arquitectura y funcionamiento interno

![Figura 7.1 — Flujos principales del sistema](diagramas/flujos-operaciones.svg)

### 7.1 Comunicación entre frontend y backend

LabControl **no** tiene un frontend y un backend separados por una API REST. Next.js los une en un solo proceso:

- **Server Components** (páginas): se ejecutan en el servidor, consultan la base y envían HTML al navegador.
- **Componentes cliente** (`"use client"`): solo donde hay interacción (mapa, editor, formularios).
- **Server Actions** (`"use server"` en `src/app/acciones/`): funciones del servidor que el formulario invoca directamente. Next.js las convierte en peticiones `POST` protegidas.
- **Rutas API** (`src/app/api/`): solo para lo que no es un formulario: `salud` (monitoreo), `capturas` (script PowerShell) y `auth/renovar`.

### 7.2 Qué ocurre cuando un usuario presiona «Guardar» (ejemplo real)

Caso: el administrador completa el código pendiente de un mouse en **Inventario → Pendientes → Editar**.

1. **Navegador.** El formulario valida el formato y envía los datos a la Server Action `editarComponente` (`src/app/acciones/inventario.ts`).
2. **Permiso.** `const u = await exigirAdmin();` comprueba el JWT de la cookie, que la sesión siga vigente en `sesiones_auth` y que el rol sea ADMINISTRADOR. Si no lo es, se detiene.
3. **Validación.** `editarComponenteSchema.safeParse(...)` (Zod) revisa los campos. Si algo falla, devuelve los errores **y los valores enviados**, para que el formulario no se vacíe.
4. **Transacción con contexto.** Todo ocurre dentro de una transacción con el usuario actual:

```ts
await conContexto({ usuarioId: u.id }, async (tx) => {
  const anterior = await tx.componente.findUniqueOrThrow({ where: { id } });
  const dup = await duplicadosComponente(tx, datos, id);        // ¿código ya usado?
  if (Object.keys(dup).length) throw new ErrorDuplicado(dup);
  const actualizado = await tx.componente.update({ where: { id }, data: { ...datos, tipo, actualizadoPorId: u.id } });
  // … calcula los campos que cambiaron …
  await auditar(tx, { usuarioId: u.id, accion: "COMPONENTE_EDITADO", entidad: "componente", entidadId: id, detalles: cambios });
});
```

5. **Base de datos.** `conContexto` ejecuta `set_config('lc.usuario_id', …)`. La política RLS de `componentes` solo permite `UPDATE` si `lc.es_admin()` es verdadero. El índice único impide códigos repetidos y un CHECK rechaza textos como «pendiente» guardados como código.
6. **Errores.** Un código duplicado devuelve «Código duplicado: no se guardó nada.» y la transacción completa se revierte. Si el error es inesperado, se registra en el servidor y el usuario ve un mensaje genérico.
7. **Actualización de la interfaz.** `revalidatePath("/inventario", "layout")` invalida las páginas del inventario. Al volver a mostrarse, los indicadores se recalculan desde la base: el porcentaje de avance cambia sin pasos adicionales.

### 7.3 Validaciones en tres capas

| Capa | Ejemplo | Para qué |
| --- | --- | --- |
| Cliente | Formato del correo, campos obligatorios | Rapidez y comodidad del usuario |
| Servidor | Esquemas Zod, `exigirAdmin()`, `MAXIMO_POR_ROL` | Seguridad: el cliente se puede manipular |
| Base de datos | RLS, CHECK, índices únicos parciales, triggers del esquema `lc` | Última defensa, también ante errores del propio código |

### 7.4 Autenticación

1. El usuario escribe su correo. Se valida el dominio (`@unah.edu.hn` para el personal; `@unah.hn` para estudiantes) en el cliente y en el servidor.
2. Si el correo está autorizado, se genera un código de 6 dígitos (`crypto.randomInt`), se guarda **su HMAC** (nunca el código) y se envía por correo. La respuesta es idéntica exista o no el correo, para no revelar quién está registrado.
3. El código vence en 5 minutos, es de un solo uso y admite 5 intentos. Hay límites de reenvío por correo y por IP.
4. Al verificarlo se crean una fila en `sesiones_auth` y dos cookies **HttpOnly**: `lc_acceso` (JWT de 15 minutos) y `lc_sesion` (renovación).
5. En cada petición se verifica el JWT **y** que la sesión siga vigente y el usuario activo. Por eso revocar un acceso surte efecto de inmediato.

### 7.5 Roles y permisos

| Acción | ADMINISTRADOR | INGENIERO (docente) | ESTUDIANTE |
| --- | :-: | :-: | :-: |
| Ver mapa y disponibilidad | Sí | Sí | Sí (vista simplificada) |
| Usar computadoras | Sí (hasta 10) | Sí (hasta 10) | 1 a la vez, con QR válido |
| Reportar fallas | Sí | Sí | Sí |
| Supervisar y cerrar usos ajenos (con motivo) | Sí | Sí | No |
| Gestionar incidencias | Sí | Sí | No |
| Ver inventario y fichas | Sí | Sí | No |
| Crear/editar equipos y componentes, completar códigos | Sí | No | No |
| Editar la distribución del mapa | Sí | No | No |
| Importar Excel, capturas de hardware | Sí | No | No |
| Historial y reportes | Completo | Lectura | Solo el propio |
| Autorizar usuarios y cambiar roles | Sí | No | No |

Los permisos se aplican dos veces: en el servidor (guardias de `src/lib/auth/sesion.ts`) y en PostgreSQL (políticas RLS que leen el rol con `lc.rol_actual()`, una función `SECURITY DEFINER`). El navegador **nunca** decide el rol.

### 7.6 Manejo de errores

- Las acciones devuelven un objeto `{ ok, mensaje }` o `{ error, errores, valores }` y la interfaz lo muestra junto al campo.
- Los errores de PostgreSQL con significado de negocio (por ejemplo `ESTACION_SIN_UBICACION`, `EQUIPO_EN_USO`, `ZONA_NO_PERMITIDA`) se traducen a mensajes comprensibles.
- Los errores inesperados se escriben con `console.error` en el registro del servidor (`.labcontrol\servidor-errores.log` cuando se inicia con el lanzador) y el usuario ve un mensaje genérico, sin datos internos.

### 7.7 Persistencia

Todos los datos viven en PostgreSQL. En local, el contenedor `labcontrol-db` guarda los archivos en el volumen Docker **`labcontrol_pgdata`**. Detener LabControl, cerrar Docker o reiniciar Windows **no** borra el volumen. Solo `docker compose down -v` o borrar el volumen eliminarían los datos: nunca lo haga sin un respaldo (capítulo 13).

---

## Capítulo 8. Base de datos

![Figura 8.1 — Modelo entidad-relación](diagramas/modelo-datos.svg)

### 8.1 Tablas

| Grupo | Tabla | Propósito |
| --- | --- | --- |
| Acceso | `usuarios` | Personal y estudiantes; rol; activo/revocado; cuenta de presentación |
| | `sesiones_auth` | Sesiones revocables que respaldan el JWT |
| | `codigos_otp` | Códigos de un solo uso (solo el HMAC) |
| | `auditoria` | Registro inmutable de acciones (la aplicación solo inserta y lee) |
| | `importaciones_inventario` | Cada importación del Excel con su SHA-256 e informe |
| Laboratorio físico | `laboratorios` | Laboratorio y `version_distribucion` (concurrencia del mapa) |
| | `areas` | Zonas del plano: estaciones y prácticas |
| | `posiciones` | Posiciones físicas (01–20 y P1–P4) con coordenadas |
| | `ubicaciones_estaciones` | Qué computadora ocupa qué posición, con historial |
| | `mobiliario` | Sillas y otros muebles |
| Inventario | `estaciones` | Computadoras (equipos): identidad, códigos, categoría, estado operativo |
| | `componentes` | CPU, monitor, teclado, mouse, cables… con estado de inventario |
| | `asignaciones_componentes` | Qué componente pertenece a qué equipo, con historial |
| | `capturas_hardware` | Capturas automáticas del script PowerShell |
| | `tokens_captura` | Autorizaciones temporales para enviar capturas |
| Uso | `sesiones_laboratorio` | Entrada y salida de una persona al laboratorio |
| | `sesiones_uso` | Uso de una computadora: inicio, fin, posición, responsable |
| Fallas | `incidencias` | Fallas reportadas y su estado |
| | `incidencias_eventos` | Línea de tiempo de cada incidencia |
| | `mantenimientos` | Atenciones y reparaciones |

### 8.2 Llaves, relaciones y restricciones clave

- **Llaves primarias:** UUID generados por la base (`auditoria` usa `bigserial`).
- **Llaves foráneas** con `ON DELETE RESTRICT` en los datos de negocio: no se puede borrar un equipo que tiene historial.
- **Índices únicos:** `estaciones.codigo`, `estaciones.codigo_patrimonial`, `componentes.codigo_patrimonial`, `componentes.clave_importacion`, `mobiliario.codigo_patrimonial`, `usuarios.correo`.
- **Índices únicos parciales** (la regla solo aplica a filas vigentes):
  - una asignación activa por componente (`retirado_en IS NULL`);
  - una computadora por posición y una posición por computadora (`hasta IS NULL`);
  - un uso abierto por estación;
  - una entrada abierta al laboratorio por usuario.
- **CHECK:** dominio del correo según el rol; códigos que no contengan «pendiente», «sin código», «por registrar» o «por verificar»; `fin_en ≥ inicio_en`; intentos de OTP entre 0 y 5.
- **Triggers** (esquema `lc`): `validar_ubicacion` (zona según categoría), `completar_inicio_uso` (hora del servidor, posición vigente, responsable), `proteger_uso` (inicio inmutable), `validar_inicio_uso` (un estudiante, una estación).
- **Índices de rendimiento:** por tipo y estado de componente, por estación y fecha de uso, por estado de incidencia, por entidad de auditoría.

### 8.3 Cómo se relacionan las entidades principales

- **Equipo ↔ componentes:** mediante `asignaciones_componentes`. Sustituir un componente cierra su asignación (`retirado_en`) y crea otra: se conserva la historia. Los componentes pertenecen al **equipo**, nunca a una posición del mapa.
- **Equipo ↔ posición física:** mediante `ubicaciones_estaciones`. Mover un equipo cierra su ubicación vigente y crea una nueva con el tipo de movimiento (ASIGNACION, TRASLADO, INTERCAMBIO). El `id` y el `codigo` del equipo no cambian.
- **Usuario ↔ uso:** `sesiones_uso.usuario_id` (quién usa), `responsable_id` (docente presente) y `posicion_id` (dónde estaba el equipo en ese momento). La duración es `fin_en − inicio_en`.
- **Equipo ↔ incidencias ↔ mantenimientos:** una incidencia pertenece a un equipo (y opcionalmente a un componente). Sus eventos forman la línea de tiempo y, al resolverla, se registra el mantenimiento.
- **Auditoría:** cada acción relevante guarda quién, qué entidad, cuándo y los valores anteriores y nuevos.

### 8.4 Estados: no confundirlos

| Estado | Dónde se guarda | Valores | Quién lo cambia |
| --- | --- | --- | --- |
| **Ocupación** | Se **deriva** de `sesiones_uso` abiertas | Libre / ocupada | Al usar y liberar |
| **Operativo** | `estaciones.estado` | OPERATIVA, FALLA, MANTENIMIENTO, BAJA | El personal, desde la ficha, con motivo |
| **Inventario** | `componentes.pendiente` y `componentes.por_verificar` | Confirmado / pendiente de registrar / pendiente de verificación | El administrador, al completar códigos |

Una computadora puede estar **operativa y disponible** aunque tenga códigos pendientes.

### 8.5 Migraciones

| Migración | Contenido |
| --- | --- |
| `20261201014639_inicial` | Tablas, enums, claves e índices |
| `20261201014706_seguridad_rls` | CHECK, índices parciales, esquema `lc`, permisos y políticas RLS |
| `20261201015528_permisos_funcion_rls` | Permiso de esquema para la función de rol |
| `20261201025855_capturas_lectura_sistema` | Lectura de capturas en contexto sistema |
| `20261204041536_agregar_rol_estudiante` | Rol ESTUDIANTE |
| `20261204052829_politicas_por_rol` | Políticas por rol |
| `20261204062909_estudiantes_autorregistro` | Autorregistro de estudiantes |
| `20261204154907_control_uso_por_rol` | Límites de uso por rol |
| `20261204163031_cierre_automatico_usos` | Cierre de usos abandonados |
| `20261204164604_historial_personal` | Historial propio |
| `20261205070000_mapa_dinamico_inventario_real` | Áreas, posiciones, ubicaciones, mobiliario, importaciones y triggers del mapa |
| `20261205090000_mantenimiento_cierre_personal` | El personal cierra atenciones abiertas |
| `20261205091000_uso_campos_inmutables` | Trigger `lc.proteger_uso` |
| `20261207220215_registro_estudiante_al_verificar` | La cuenta del estudiante se crea al verificar |
| `20261208024847_incidencias_ciclo_completo` | Línea de tiempo y asignación de incidencias |
| `20261209033652_inventario_pendientes_verificacion` | Estados pendiente de registrar y de verificación |
| `20261209050000_admin_correo_presentacion` | Cuenta temporal de presentación |

Se aplican con `npm.cmd run db:migrate` (`prisma migrate deploy`) usando el rol **`labcontrol_migrator`**. La aplicación usa **`labcontrol_app`**, que no puede crear ni modificar tablas.

### 8.6 Cómo agregar una entidad sin dañar la información

1. Cree una rama (`feat/...`).
2. Edite `prisma/schema.prisma`. Los campos nuevos deben ser **opcionales** (`String?`) o tener un valor por defecto (`@default(...)`): así las filas existentes siguen siendo válidas.
3. Genere la migración **contra una base de pruebas**, nunca contra la real:

```powershell
$env:MIGRATION_DATABASE_URL = "<URL del .env con /labcontrol_pruebas al final>"
npx.cmd prisma migrate dev --name agregar_<algo> --create-only
```

4. Revise y complete el SQL generado en `prisma/migrations/<fecha>_agregar_<algo>/migration.sql`:
   - `ALTER TABLE … ENABLE ROW LEVEL SECURITY; … FORCE ROW LEVEL SECURITY;`
   - las políticas (`CREATE POLICY …`), copiando el patrón de una tabla parecida;
   - los permisos (`GRANT SELECT, INSERT … TO labcontrol_app;`).
5. Aplíquela en la base de pruebas (`npx.cmd prisma migrate deploy`) y ejecute `npm.cmd run test:rls`.
6. **Nunca** edite una migración que ya esté en `main`: cree otra nueva.
7. Antes de aplicarla en la base real, genere un respaldo (capítulo 13).

---

## Capítulo 9. Administración del inventario

> **Regla de oro: nunca invente un código para «completar» el inventario.** Si un código no se puede leer en la etiqueta física, déjelo **pendiente de registrar**. Si hay duda, márquelo **pendiente de verificación** con una nota. Un inventario incompleto pero veraz vale más que uno completo e inventado.

### 9.1 Inventario incompleto frente a sistema incompleto

- **Sistema informático completo:** todas las funciones existen y están probadas (registrar, editar, verificar, buscar, auditar).
- **Inventario incompleto:** faltan datos **físicos** que alguien debe leer en el aula (etiquetas de patrimonio).

El panel **Inventario → Pendientes** mide lo segundo. Hoy: 71,3 % confirmado (134 de 188 componentes).

> **Figura 9.1.** Panel «Inventario pendiente» con avance real, indicadores y tabla por tipo de componente. [captura: 06_inventario_pendiente.png]

### 9.2 Consultar el inventario y los componentes

- **Inventario:** lista de equipos con búsqueda por código o número de caja, y filtros por estado y por área (laboratorio o prácticas).
- **Ficha del equipo** (clic en un equipo): identificación, especificaciones técnicas (de la captura automática), componentes asociados, estado operativo, reporte de fallas e historial técnico.
- **Inventario → Componentes:** búsqueda y filtros por tipo y estado. Por ejemplo, `G-160` muestra los 19 monitores integrados.

> **Figura 9.2.** Lista del inventario. [captura: 05_inventario.png]

> **Figura 9.3.** Ficha de un equipo con componentes pendientes. [captura: 09_ficha_caja_33_con_pendientes.png]

> **Figura 9.4.** Monitores integrados desde `Monitores.xlsx` (búsqueda `G-160`). [captura: 07_monitores_integrados.png]

### 9.3 Identificar información incompleta

En **Inventario → Pendientes**:

1. Los indicadores muestran los equipos con inventario completo, los equipos con pendientes, los componentes sin registrar y los componentes por verificar.
2. Use los filtros **Sin registrar**, **Por verificar** o un **tipo de componente**.
3. La tabla de equipos que requieren revisión enlaza directamente a la edición.

En las fichas, los campos sin dato muestran **«Pendiente de registrar»** y los dudosos **«Pendiente de verificación»**. Son **etiquetas de la interfaz**, no se guardan como código: la base lo impide con un CHECK.

### 9.4 Registrar un código pendiente o corregir uno existente

1. **Inventario → Pendientes** → elija el componente → **Editar** (o desde la ficha del equipo → componente → **Editar**).
2. Escriba el código patrimonial tal como aparece en la etiqueta física. Opcionalmente, agregue el número de serie y el número de parte.
3. Si lo comprobó físicamente, marque la verificación y escriba una nota (por ejemplo, «leído en etiqueta el 12/01»).
4. **Guardar.** El indicador de avance se actualiza al instante.

Cada cambio queda en la **auditoría** con el usuario, la fecha y los valores anterior y nuevo. Se consulta en la ficha del equipo (**Historial técnico → Cambios registrados**) y en **Administración → Auditoría reciente**.

### 9.5 Evitar códigos duplicados

El sistema rechaza un código patrimonial que ya pertenezca a otro equipo o componente, con el mensaje «Código duplicado: no se guardó nada.». Se comprueba en tres lugares: el servidor (`duplicadosComponente`), el índice único de la base y la importación. Si aparece un duplicado real (dos etiquetas iguales), regístrelo en las observaciones y repórtelo a la jefatura: **no** modifique un código para que «quepa».

### 9.6 Registrar un equipo nuevo

**Inventario → Registrar equipo** (`/inventario/nueva`), solo para administradores:

- **Identificador lógico:** por ejemplo `CAJA-40`. Es la identidad del equipo y debe ser único.
- **Código de inventario**, número de serie y número de caja: este último **no** determina la posición en el mapa.
- **Categoría:** Laboratorio o Prácticas.

Después agregue sus componentes (9.7) y ubíquelo en el mapa (9.8).

### 9.7 Agregar un componente

Desde la ficha del equipo use **Registrar componente nuevo**, o **Asociar** si el componente ya existe. Elija el tipo (CPU, monitor, teclado, mouse, cable de alimentación, cable adicional, accesorio u otro) y escriba sus datos. Si el componente estaba en otro equipo, el sistema registra la **sustitución** y conserva el historial.

### 9.8 Reubicar una computadora

**Laboratorio → Editar distribución** (solo administradores):

| Acción | Con mouse | En teléfono o tableta |
| --- | --- | --- |
| Mover a una posición vacía | Arrastrar y soltar | Tocar la computadora y luego la posición |
| Intercambiar | Soltar sobre otra computadora | Tocar una y luego la otra |
| Ubicar un equipo sin ubicación | Elegirlo en la lista y tocar la posición | Igual |
| Retirar del mapa | Seleccionar → «Retirar del mapa» | Igual (barra inferior) |

Los cambios no se aplican hasta pulsar **Guardar**; antes se pueden deshacer. Al guardar:

- se registra cada movimiento en el historial de ubicaciones y en la auditoría;
- las computadoras en uso no se pueden mover;
- dos computadoras nunca ocupan la misma posición;
- si otro administrador guardó antes, aparece **Recargar**: nada se sobrescribe sin aviso.

> **Figura 9.5.** Editor de distribución. [captura: 04_editar_distribucion.png]

> **Primera tarea pendiente:** las 23 computadoras reales están **sin ubicación asignada** porque su posición física aún no se ha confirmado. Hasta que se ubiquen no se puede registrar su uso. Ubíquelas con el editor **después de comprobar en el aula** dónde está cada caja.

### 9.9 Equipos de prácticas

Los 4 equipos de prácticas (PR-01 a PR-04) son equipos de la categoría **Prácticas** y solo se pueden ubicar en el **Área de prácticas** (posiciones P1–P4), que está separada de la distribución principal. La base de datos lo garantiza con el trigger `lc.validar_ubicacion`. Se consultan con el filtro **Prácticas** del inventario.

> **Figura 9.6.** Equipos de prácticas. [captura: 10_equipos_de_practicas.png]

### 9.10 Mobiliario

**Inventario → Mobiliario** muestra las 21 sillas importadas, con su código y su estado (bueno, dañado o retirado). El ingeniero puede consultarlas; solo el administrador las modifica.

### 9.11 Actualizar el inventario desde un Excel nuevo

1. Genere un respaldo (capítulo 13).
2. Copie el Excel a `datos-privados\`.
3. Ejecute la **vista previa** (`npm.cmd run inventario:importar -- <archivo>`) y lea el informe que se guarda en `datos-privados\informes\`.
4. Si todo es correcto, aplique con `--aplicar`. La importación es idempotente: no duplica registros ni revierte los códigos completados desde la interfaz.

Especificación del importador: [IMPORTACION_EXCEL.md](IMPORTACION_EXCEL.md).

---

## Capítulo 10. Administración del laboratorio

### 10.1 Iniciar y detener el sistema

| Acceso directo | Qué hace |
| --- | --- |
| **LabControl UNAH** | 1) Comprueba Node.js y Docker y abre Docker Desktop si hace falta. 2) Inicia solo `labcontrol-db` y `labcontrol-mail`. 3) Aplica migraciones pendientes (no borra datos). 4) Compila **solo** si el código cambió. 5) Inicia el servidor en segundo plano. 6) Comprueba que `/api/salud` responda **como LabControl**. 7) Abre el navegador. Si ya está abierto, solo abre el navegador: no duplica el servidor. Si el puerto 3000 lo usa otro programa, lo indica y no lo detiene. |
| **Detener LabControl** | Detiene solo los servidores de esta carpeta (puertos 3000 y 3100) y los contenedores del proyecto. No toca otros proyectos ni borra datos. |
| **LabControl - Demostración (datos de prueba)** | Abre `http://127.0.0.1:3100` sobre la base aislada `labcontrol_pruebas`, con datos sintéticos y la franja «Entorno de PRUEBAS». |

Los registros quedan en `.labcontrol\` (`preparacion.log`, `servidor.log`, `servidor-errores.log`).

### 10.2 Iniciar sesión

1. Abra `http://localhost:3000` y escriba su correo institucional.
2. Copie el código de 6 dígitos desde el buzón local `http://localhost:8025` (en el VPS llegará a su correo real).
3. **Cerrar sesión:** botón en la parte inferior del menú.

> **Figura 10.1.** Pantalla de acceso. [captura: 01_acceso_institucional.png]

> **Figura 10.2.** Panel principal. [captura: 02_panel_principal.png]

### 10.3 Administrar usuarios y permisos

**Administración → Autorizar acceso:** escriba el correo `@unah.edu.hn`, el nombre y el rol (Ingeniero o Administrador). Desde la misma pantalla puede **revocar** un acceso (efecto inmediato) o **cambiar el rol**. Los estudiantes no se autorizan aquí: se registran solos mediante el QR.

> **Figura 10.3.** Administración: usuarios, auditoría y QR (entorno de pruebas, cuentas sintéticas). [captura: 15_administracion.png]

**Cuenta de presentación.** Mientras no exista el correo institucional, existe una sola cuenta temporal con correo personal. Al tener el correo institucional:

```powershell
npm.cmd run admin:registrar                            # administrador institucional real
npm.cmd run admin:registrar -- --retirar-presentacion  # desactiva la cuenta temporal
```

### 10.4 Registrar ingresos, uso y salidas

1. **Laboratorio → Registrar entrada.**
2. Toque en el mapa una o varias computadoras **disponibles** (verde) → **Usar computadoras**. La hora la fija el servidor, el estado cambia a **Ocupada** y se guardan la posición y el docente responsable.
3. Al terminar: seleccione su computadora → **Liberar** (con observaciones opcionales). Se calcula la duración.
4. **Registrar salida** cierra la entrada al laboratorio.

Reglas: una computadora no puede tener dos usos abiertos; un estudiante usa una sola a la vez; los usos abandonados se cierran automáticamente después de `USO_MAX_HORAS` (8 h por defecto). El personal puede cerrar el uso de otra persona indicando el motivo.

> **Figura 10.4.** Mapa con uso (entorno de pruebas, datos sintéticos). [captura: P01_mapa_con_uso_sintetico.png]

### 10.5 Consultar historiales

**Historial** filtra por fecha, equipo, persona y rol, muestra la duración y exporta a CSV (compatible con Excel). Los estudiantes solo ven su propio historial.

> **Figura 10.5.** Historial de uso (entorno de pruebas). [captura: P03_historial_sintetico.png]

### 10.6 Reportar y resolver incidentes

1. **Reportar:** en el mapa (**Reportar falla**) o en la ficha del equipo: componente afectado (opcional) y descripción. Quedan registrados la fecha, la hora y quién reporta.
2. **Seguimiento:** en **Incidencias**, abra la incidencia para asignarla, comentar y pasarla a **En proceso**.
3. **Resolver:** pásela a **Resuelta** con la solución aplicada. Se registra el mantenimiento y queda en la línea de tiempo.

> **Figura 10.6.** Incidencias (entorno de pruebas). [captura: P04_incidencias_sinteticas.png]

### 10.7 Marcar un equipo fuera de servicio y devolverlo

En la ficha del equipo → **Estado operativo**: elija **Falla**, **Mantenimiento** o **Baja** y escriba el motivo → **Guardar estado**. El mapa lo muestra con su símbolo y ya no se puede seleccionar para uso. Para devolverlo, elija **Operativa (disponible para uso)**. No se puede cambiar el estado mientras alguien lo está usando.

### 10.8 Estadísticas

- **Inicio:** computadoras en el mapa, disponibles, ocupadas, con falla, en mantenimiento o baja, y el avance del inventario.
- **Reportes:** horas de uso por equipo, día, franja horaria y rol, con exportación CSV.

Todo se calcula desde la base de datos real. Si no hay registros, se muestra 0 o un estado vacío («No hay registros de utilización», «No se han reportado incidentes»).

> **Figura 10.7.** Reportes de uso (entorno de pruebas). [captura: P05_reportes_sinteticos.png]

### 10.9 Códigos QR

- **Laboratorio → QR para estudiantes** (`/qr/pantalla`): QR rotativo (cambia cada `QR_VENTANA_SEGUNDOS`, 60 s por defecto) para proyectar en el aula. El estudiante lo escanea, escribe su correo `@unah.hn` y verifica el código.
- **Acceso desde teléfonos:** la computadora y los teléfonos deben estar en la **misma red**. El lanzador muestra la dirección `http://<IP-local>:3000` y el QR apunta a ella. Windows debe tener esa red como **Privada** y permitir el puerto 3000 solo en ese perfil:

```powershell
New-NetFirewallRule -DisplayName "LabControl UNAH (red privada)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Profile Private -Action Allow
```

- Si la red universitaria aísla los dispositivos entre sí, active la **zona con cobertura inalámbrica móvil** de Windows (o un punto de acceso del teléfono), conecte los teléfonos a esa red y reinicie LabControl. **No** abra puertos en el router ni use túneles públicos.

> **Figura 10.8.** QR para estudiantes. [captura: 16_qr_estudiantes.png]

---

## Capítulo 11. Git y trabajo colaborativo

### 11.1 Solicitar acceso

1. Cree una cuenta en GitHub.
2. Pida al administrador del repositorio, hoy el propietario `Leon1891` y en el futuro una cuenta institucional (capítulo 20), que le invite como colaborador con permiso **Write**.
3. Acepte la invitación desde el correo o desde <https://github.com/Leon1891/labcontrol/invitations>.

### 11.2 Ramas del proyecto

```
main      versiones estables (solo mediante PR desde develop, con aprobación)
develop   integración del período
feat/…    una rama por funcionalidad o tarea, creada desde develop
fix/…     correcciones
docs/…    documentación
```

Nunca trabaje directamente en `main`. `main` y `develop` están protegidas: solo aceptan cambios mediante Pull Request con revisión y CI en verde.

### 11.3 Ciclo diario

```powershell
git switch develop
git pull                                  # actualizar la copia local
git switch -c feat/codigo-qr-imprimible   # crear una rama para su tarea
# … editar …
git status                                # ver qué cambió
git add src/app/qr/pantalla/page.tsx      # preparar archivos concretos
git commit -m "feat(qr): versión imprimible del QR"   # Conventional Commits en español
git push -u origin feat/codigo-qr-imprimible          # subir la rama
```

Después abra el **Pull Request** hacia `develop` en GitHub (o con `gh pr create --base develop`) y complete la plantilla: qué cambia, cómo se probó y capturas si es visual.

### 11.4 Revisar cambios de otra persona

1. En el PR, abra **Files changed** y lea cada archivo.
2. Pruebe localmente: `git fetch` → `git switch <rama>` → `npm.cmd run typecheck` → `npm.cmd test`.
3. Comente en las líneas concretas. Apruebe solo si el CI está en verde y cumple la lista del capítulo 12.6.

### 11.5 Resolver conflictos

```powershell
git switch feat/mi-rama
git fetch origin
git merge origin/develop       # NO use rebase sobre commits ya publicados
# Git marca los archivos en conflicto con <<<<<<< ======= >>>>>>>
# Edite cada archivo conservando ambas funcionalidades, luego:
git add <archivo>
git commit                     # confirma la fusión
npm.cmd run typecheck; npm.cmd test
git push
```

Si el conflicto está en `prisma/migrations/`, **no** edite migraciones existentes: renombre la suya con una fecha posterior.

### 11.6 Integrar y proteger la rama principal

- Fusione los PR hacia `develop` con **Create a merge commit**, que conserva la autoría de cada commit. No use *squash* en ramas de larga duración.
- Al final del período, el responsable abre un PR `develop → main`, lo revisa y lo fusiona.
- Las reglas de protección se configuran en GitHub: **Settings → Rules → Rulesets**. Exigen un PR, una aprobación y el CI en verde, y prohíben el *force push* y el borrado de `main` y `develop`.

### 11.7 Recuperar una versión estable

```powershell
git fetch --tags
git tag -l                       # v1.0.0, v1.0.1, v1.1.0 …
git switch -c revision-v1.1.0 v1.1.0   # rama nueva desde la versión estable
```

Para deshacer en `main` un cambio ya publicado, use `git revert <commit>` en una rama y abra un PR. **Nunca** use `git push --force` ni borre el historial: se perdería la autoría de quienes desarrollaron el proyecto.

### 11.8 Ejemplo de distribución de tareas para un equipo nuevo

| Integrante | Rama | Tarea sugerida (capítulo 16) |
| --- | --- | --- |
| Persona 1 (coordinación) | `develop`, revisiones | Revisar PR, integrar, mantener la documentación y el CHANGELOG |
| Persona 2 (inventario) | `feat/verificacion-inventario` | Completar en la interfaz los códigos pendientes verificados en el aula (sin código nuevo) |
| Persona 3 (interfaz) | `feat/importacion-web` | Importación del Excel desde la interfaz |
| Persona 4 (pruebas) | `test/e2e` | Pruebas automatizadas de extremo a extremo |
| Persona 5 (infraestructura) | `docs/vps` | Preparar con la universidad el despliegue en el VPS |

Guía detallada paso a paso: [GUIA_GIT.md](GUIA_GIT.md) y [CONTRIBUTING.md](../CONTRIBUTING.md).

---

## Capítulo 12. Pruebas y mantenimiento

### 12.1 Pruebas existentes

| Comando | Qué prueba | Base de datos | Resultado del 9/12/2026 |
| --- | --- | --- | --- |
| `npm.cmd run typecheck` | Tipos de TypeScript | — | 0 errores |
| `npm.cmd run lint` | ESLint | — | 0 problemas |
| `npm.cmd test` | 147 pruebas unitarias (Vitest, 14 archivos) | — | 147/147 |
| `npm.cmd run test:rls` | Políticas RLS, CHECK y triggers con los roles reales | Pruebas | 89/89 |
| `npm.cmd run test:concurrencia` | Operaciones simultáneas (uso, traslado, misma posición) | Pruebas | 12/12 |
| `npm.cmd run test:escenarios` | 20 escenarios de aceptación de negocio | Pruebas | 19/19 automáticos + 1 manual (teléfono) |
| `npm.cmd run test:flujo` | Rutas y protecciones HTTP con el servidor en marcha | Pruebas | 39/39 |
| `npm.cmd run build` | Compilación de producción | — | Correcta |
| `npm.cmd run datos:verificar` | Ausencia de datos ficticios | **Real** (solo lectura) | 14/14 controles en 0 |

Las pruebas que escriben datos **se niegan a ejecutarse** si `DATABASE_URL` no apunta a una base cuyo nombre contenga «prueba» (`scripts/solo-pruebas.ts`).

### 12.2 Entorno de pruebas aislado

```powershell
# 1) Crear la base de pruebas (una sola vez)
npm.cmd run db:crear -- labcontrol_pruebas
# 2) En la misma ventana de PowerShell, apuntar a ella
$env:DATABASE_URL = (Select-String '^DATABASE_URL=' .env).Line.Split('=',2)[1] -replace '/labcontrol$','/labcontrol_pruebas'
$env:MIGRATION_DATABASE_URL = (Select-String '^MIGRATION_DATABASE_URL=' .env).Line.Split('=',2)[1] -replace '/labcontrol$','/labcontrol_pruebas'
npx.cmd prisma migrate deploy
npm.cmd run db:seed:pruebas      # datos sintéticos
npm.cmd run test:rls; npm.cmd run test:concurrencia; npm.cmd run test:escenarios
```

Para `test:flujo` se necesita un servidor conectado a la base de pruebas: abra el acceso directo **LabControl - Demostración** y ejecute `$env:APP_URL='http://127.0.0.1:3100'; npm.cmd run test:flujo`.

### 12.3 Verificar una funcionalidad nueva y la compilación

1. Escriba pruebas unitarias para la lógica pura (`tests/unit/`) y, si toca permisos, agregue casos a `scripts/probar-rls.ts`.
2. Ejecute `typecheck`, `lint`, `test` y `build`.
3. Pruébela en el navegador con el entorno de demostración, en escritorio y a 375 px de ancho (teléfono).

### 12.4 Detectar errores y consultar registros

| Dónde | Qué contiene |
| --- | --- |
| `.labcontrol\servidor-errores.log` | Errores del servidor iniciado con el acceso directo |
| `.labcontrol\preparacion.log` | Migraciones, seed y compilación del lanzador |
| Consola del navegador (F12) | Errores de la interfaz |
| `docker logs labcontrol-db` | Errores de PostgreSQL |
| `http://localhost:8025` | Correos enviados (códigos) |
| **Administración → Auditoría** | Quién hizo qué y cuándo |

### 12.5 Probar cambios de base de datos y actualizar dependencias

- Las migraciones se prueban **primero** en `labcontrol_pruebas`, después en una restauración del respaldo y solo al final en la base real.
- Para actualizar dependencias, hágalo en una rama: `npm.cmd outdated` → actualice **un paquete a la vez** (`npm.cmd install <paquete>@<versión>`) → ejecute todas las pruebas → abra un PR. Evite saltos de versión mayor (Next, Prisma, React) sin leer sus guías de migración.

### 12.6 Lista de comprobación antes de integrar un cambio importante

- [ ] La rama parte de `develop` actualizada y no tiene conflictos.
- [ ] `npm.cmd run typecheck` y `npm.cmd run lint` sin errores.
- [ ] `npm.cmd test` en verde, con pruebas nuevas para la lógica nueva.
- [ ] Si cambia la base: la migración es nueva, tiene RLS y permisos, y `test:rls` pasa.
- [ ] `npm.cmd run build` correcto.
- [ ] Probado en el navegador (escritorio y teléfono).
- [ ] Sin datos ficticios en la base real (`npm.cmd run datos:verificar`).
- [ ] Sin secretos, Excel institucional, respaldos ni datos personales en el commit (`git diff --staged`).
- [ ] Documentación y `CHANGELOG.md` actualizados.
- [ ] PR revisado por otra persona y CI en verde.

### 12.7 Recuperar el sistema ante una falla

1. Lea el mensaje del lanzador y `.labcontrol\servidor-errores.log`.
2. Si el problema es de código: `git switch main` y `git pull`, o vuelva a la etiqueta estable (11.7).
3. Si el problema es de datos: restaure el último respaldo en una base aparte, compruébelo y reemplace la base (capítulo 13).

---

## Capítulo 13. Respaldos y recuperación

### 13.1 Qué respaldar y dónde

| Elemento | Por qué | Dónde guardarlo |
| --- | --- | --- |
| Base de datos (`.dump` + `.sha256`) | Inventario, usos, incidencias, auditoría | `datos-privados\respaldos\` **y** una copia fuera de la computadora (unidad institucional autorizada) |
| Excel institucional y `Monitores.xlsx` | Fuente original del inventario | Carpeta de entrega privada |
| `.env` | Secretos de esta instalación | Solo en la computadora; **no** se copia a la carpeta de entrega |
| Código | Ya está en GitHub | Repositorio |

Los respaldos contienen correos y el inventario institucional: **nunca** los suba a GitHub ni a carpetas públicas. `.gitignore` bloquea `*.dump`, `*.sql` y `*.backup`.

### 13.2 Generar un respaldo

```powershell
powershell -ExecutionPolicy Bypass -File scripts\respaldar-labcontrol.ps1 -Etiqueta antes-de-cambio
```

El script ejecuta `pg_dump -Fc` dentro del contenedor, comprueba que el archivo sea legible con `pg_restore --list`, lo copia a `datos-privados\respaldos\` y guarda su SHA-256. Hágalo **antes** de cada importación, migración o actualización y al final de cada semana de uso.

### 13.3 Restaurar y verificar

```powershell
powershell -ExecutionPolicy Bypass -File scripts\restaurar-labcontrol.ps1 -Archivo datos-privados\respaldos\<archivo>.dump
```

El script verifica el SHA-256 y restaura en una base **nueva** (`labcontrol_prueba_restauracion`) **sin `--no-owner`**, para que las funciones RLS conserven su propietario. Después muestra los conteos y el propietario de `lc.rol_actual`. Nunca escribe sobre `labcontrol`.

**Comprobación del 9/12/2026:** el respaldo del día se restauró con 23 equipos, 188 componentes, 21 sillas, 1 usuario y 17 migraciones, y `lc.rol_actual` siguió perteneciendo a `labcontrol_rls`.

**Para reemplazar la base principal** (solo si es necesario):

1. **Detener LabControl** y luego `docker compose up -d db`.
2. En `psql` como superusuario: `ALTER DATABASE labcontrol RENAME TO labcontrol_anterior_<fecha>;` y después `ALTER DATABASE labcontrol_prueba_restauracion RENAME TO labcontrol;`.
3. Iniciar con **LabControl UNAH**. La base anterior queda como respaldo adicional.

### 13.4 Recuperar el sistema en otra computadora

1. Instale según el capítulo 5 (pasos 1 a 8).
2. Copie el `.dump` y su `.sha256` a `datos-privados\respaldos\`.
3. Restaure (13.3), reemplace la base y registre el administrador si hace falta.
4. Cree los accesos directos y compruebe con `npm.cmd run datos:verificar`.

### 13.5 Evitar pérdidas y proteger datos personales

- No ejecute `docker compose down -v` ni borre el volumen `labcontrol_pgdata`.
- No pruebe nada sobre la base real: use `labcontrol_pruebas`.
- Mantenga al menos dos respaldos recientes en lugares distintos.
- Comparta los respaldos solo con personas autorizadas por la jefatura.

Procedimiento para el VPS (cron, retención 14 + 8): [RESPALDOS.md](RESPALDOS.md).

---

## Capítulo 14. Despliegue futuro en el VPS universitario

> **Estado:** preparado y documentado, **no ejecutado**. Faltan las credenciales y la autorización de la universidad. Aquí no hay direcciones IP, dominios ni contraseñas reales: los valores `<...>` los define la institución.

### 14.1 Qué solicitar a la universidad

- Acceso SSH al VPS con un usuario con `sudo` (de preferencia una cuenta institucional del departamento, no personal).
- Dominio o subdominio institucional y autorización para emitir un certificado HTTPS.
- Puertos 80 y 443 abiertos hacia el VPS; el 22 restringido a la red o VPN institucional.
- Credenciales SMTP institucionales (o un servicio autorizado) para enviar los códigos de acceso.
- Confirmación de los dominios de correo: `DOMINIOS_DOCENTES` y `DOMINIOS_ESTUDIANTES`.
- Política de respaldos fuera del VPS (dónde y quién los custodia).
- El logotipo oficial de la UNAH, de una fuente autorizada.

### 14.2 Qué verificar en el VPS

| Recurso | Mínimo recomendado |
| --- | --- |
| CPU / RAM | 2 vCPU / 2 GB (4 GB para compilar en el servidor) |
| Disco | 20 GB más espacio para respaldos |
| Sistema | Ubuntu Server 24.04 LTS o Debian 12 |
| Software | Node.js LTS, PostgreSQL 17, Nginx, Certbot, Git |

### 14.3 Pasos (resumen; detalle en [DESPLIEGUE_VPS.md](DESPLIEGUE_VPS.md))

1. **Dependencias:** `apt install git nginx ufw postgresql-17` y Node.js LTS (NodeSource). Cree el usuario de sistema `labcontrol`.
2. **Base de datos:** cree los roles `labcontrol_migrator`, `labcontrol_app` y `labcontrol_rls` igual que `docker/postgres/init/01-roles.sh`, y la base `labcontrol`.
3. **Aplicación:** clone el repositorio en `/opt/labcontrol` → cree `.env` (sección 14.4) → `npm ci` → `npx prisma migrate deploy` → `npx prisma db seed` → `npm run build`.
4. **Migración de los datos locales:** genere un respaldo en la PC local (`respaldar-labcontrol.ps1`), cópielo al VPS por un canal seguro (`scp`) y restáurelo con `pg_restore` **sin `--no-owner`** en una base nueva. Compruebe los conteos y renómbrela. **No hay que reconstruir nada**: el mismo esquema y los mismos datos funcionan en el VPS.
5. **Servicio:** unidad `systemd` `labcontrol.service` con `Restart=always`, que ejecuta `next start` en `127.0.0.1:3000` y se inicia con el sistema.
6. **Red y HTTPS:** Nginx como proxy inverso hacia `127.0.0.1:3000`, certificado con Certbot (Let's Encrypt u otro institucional) y redirección de HTTP a HTTPS.
7. **Firewall:** `ufw allow OpenSSH`, `ufw allow 'Nginx Full'`, `ufw enable`. PostgreSQL **solo** en `127.0.0.1`.
8. **Respaldos:** script `respaldar-bd.sh` con cron diario (retención de 14 diarios y 8 semanales) y copia fuera del VPS.
9. **Monitoreo:** `curl https://<dominio>/api/salud` (por ejemplo, cada 5 minutos), `journalctl -u labcontrol` y el espacio en disco.
10. **Actualizaciones:** `git pull` de una etiqueta estable → respaldo → `npm ci` → `prisma migrate deploy` → `npm run build` → `systemctl restart labcontrol`.
11. **Recuperación:** volver a la etiqueta anterior y restaurar el último respaldo (capítulo 13).

### 14.4 Variables de entorno que cambian en el VPS

| Variable | Local | VPS |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | `https://<dominio-institucional>` |
| `COOKIE_SEGURA` | `false` (lo pone el lanzador) | vacío o `true` (cookies `Secure`) |
| `CONFIAR_PROXY` | `false` | **`true`** (detrás de Nginx) |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM` | Mailpit | SMTP institucional |
| `LAB_REDES_PERMITIDAS` | vacío | Redes del laboratorio (opcional) |
| `ADMIN_CORREO_PRESENTACION` | cuenta temporal | **vacío** (retirada) |
| Contraseñas y `JWT_SECRET`, `OTP_HMAC_SECRET` | generadas localmente | **nuevas**, generadas en el VPS |

### 14.5 Decisiones que dependen del VPS (aún desconocido)

- PostgreSQL nativo (recomendado) o en Docker.
- Certificado: Let's Encrypt o uno institucional.
- Acceso SSH directo o mediante VPN.
- Proveedor SMTP.
- Ubicación de la copia de respaldos fuera del VPS.

### 14.6 Comprobaciones posteriores al despliegue

- [ ] `https://<dominio>/api/salud` responde `{"servicio":"labcontrol","estado":"ok"}`.
- [ ] HTTP redirige a HTTPS y las cookies llevan `Secure`.
- [ ] El código de acceso llega al correo institucional.
- [ ] Los conteos coinciden con los de la base local (23 equipos, 188 componentes…).
- [ ] `npm run datos:verificar` da 0 en los 14 controles.
- [ ] El QR del aula abre el dominio institucional.
- [ ] El respaldo automático se generó y se restauró en prueba.
- [ ] Al reiniciar el VPS, el servicio vuelve solo.

---

## Capítulo 15. Cómo desarrollar nuevas funcionalidades

Ejemplos pequeños basados en la estructura real. Siga siempre el flujo del capítulo 11 (rama → PR → revisión).

### 15.1 Crear una página nueva

Cree `src/app/(portal)/prestamos/page.tsx` (todo lo que está dentro de `(portal)` usa el menú y exige sesión):

```tsx
import { requerirPersonal } from "@/lib/auth/sesion";
import { conContexto } from "@/lib/db";

export default async function PrestamosPage() {
  const u = await requerirPersonal();                    // ADMINISTRADOR o INGENIERO
  const equipos = await conContexto({ usuarioId: u.id }, (tx) =>
    tx.estacion.findMany({ select: { codigo: true }, orderBy: { codigo: "asc" } }),
  );
  return (
    <main className="p-6">
      <h1 className="text-2xl font-semibold">Préstamos</h1>
      {equipos.length === 0 ? <p>No hay equipos registrados.</p> : (
        <ul>{equipos.map((e) => <li key={e.codigo}>{e.codigo}</li>)}</ul>
      )}
    </main>
  );
}
```

La ruta queda disponible en `/prestamos`. Siempre muestre un **estado vacío** cuando no haya datos, nunca datos de ejemplo.

### 15.2 Crear un componente visual

Cree el componente en `src/components/` si se usa en varias páginas, o junto a la página si es propio de ella. Reutilice los estilos de `src/components/ui.tsx` y las clases de Tailwind existentes para mantener la identidad visual. Use `"use client"` solo si necesita estado o eventos.

### 15.3 Crear una funcionalidad de backend (Server Action)

En `src/app/acciones/<modulo>.ts`:

```ts
"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth/sesion";
import { conContexto } from "@/lib/db";
import { auditar } from "@/lib/auditoria";

const esquema = z.object({ estacionId: z.string().uuid(), notas: z.string().trim().max(1000) });

export async function guardarNotas(_: unknown, form: FormData) {
  const u = await exigirAdmin();                                  // 1. permiso
  const v = esquema.safeParse(Object.fromEntries(form));          // 2. validación
  if (!v.success) return { error: "Revisa los campos." };
  await conContexto({ usuarioId: u.id }, async (tx) => {          // 3. transacción con RLS
    await tx.estacion.update({ where: { id: v.data.estacionId }, data: { notas: v.data.notas } });
    await auditar(tx, { usuarioId: u.id, accion: "NOTAS_EDITADAS", entidad: "estacion", entidadId: v.data.estacionId }); // 4. auditoría
  });
  revalidatePath("/inventario", "layout");                        // 5. refrescar la interfaz
  return { ok: true, mensaje: "Notas guardadas." };
}
```

### 15.4 Agregar un campo a la base y crear la migración

1. En `prisma/schema.prisma`, dentro de `model Estacion`, agregue por ejemplo `garantiaHasta DateTime? @map("garantia_hasta") @db.Date`. Es opcional para no romper las filas existentes.
2. Genere la migración sobre la base de pruebas: `npx.cmd prisma migrate dev --name garantia_estaciones --create-only` (con las URL de pruebas del capítulo 12.2).
3. Revise el SQL; si es una tabla nueva, agregue RLS, políticas y `GRANT` (capítulo 8.6).
4. Aplíquela (`npx.cmd prisma migrate deploy`) y regenere el cliente (`npx.cmd prisma generate`).

### 15.5 Validaciones

- **Cliente:** atributos `required`, `maxLength` y `pattern` en el formulario.
- **Servidor:** esquema Zod en la acción. Es obligatorio, aunque el cliente ya valide.
- **Base:** `CHECK` o índice único en la migración cuando la regla debe cumplirse siempre (por ejemplo, unicidad de códigos).

### 15.6 Agregar permisos

- En el servidor: use la guardia adecuada de `src/lib/auth/sesion.ts` (`exigirAdmin`, `exigirPersonal`, `requerirUsuario`). No cree guardias nuevas si alguna existente sirve.
- En la base: agregue o ajuste la política RLS en una migración nueva y un caso en `scripts/probar-rls.ts` («Ingeniero no puede …»).
- Actualice la matriz de permisos de [CONTRATOS.md](CONTRATOS.md) §4 y la del capítulo 7.5.

### 15.7 Agregar la funcionalidad al menú

Edite `src/components/navegacion.tsx`: agregue la entrada (texto, ruta e icono de `lucide-react`) en la lista del menú, respetando qué roles la ven. Revise también la barra inferior del teléfono.

### 15.8 Escribir pruebas

```ts
// tests/unit/garantia.test.ts
import { describe, expect, it } from "vitest";
import { garantiaVigente } from "@/lib/garantia";

describe("garantiaVigente", () => {
  it("es falsa si la fecha ya pasó", () => {
    expect(garantiaVigente(new Date("2020-01-01"), new Date("2026-12-09"))).toBe(false);
  });
});
```

Ejecute `npm.cmd test`. Para reglas de base de datos, agregue el caso en `scripts/probar-rls.ts` o `scripts/probar-escenarios.ts`.

### 15.9 Documentar los cambios

- Agregue una línea en `CHANGELOG.md`, en la sección «Sin publicar».
- Si cambia la instalación, el uso o la arquitectura, actualice este manual y el documento de `docs/` correspondiente **en el mismo PR**.
- Describa en el PR cómo se probó.

---

## Capítulo 16. Trabajo pendiente para próximos períodos

### 16.1 Situación de partida

| Categoría | Contenido |
| --- | --- |
| **Funcionalidades implementadas** | Las de la sección 1.7. |
| **Funcionalidades comprobadas** | Las cubiertas por las pruebas del capítulo 12 (con resultados del 9/12/2026) y por la verificación en el navegador, en escritorio y a 375 px. |
| **Pendientes de inventario físico** | 17 códigos sin registrar (3 CPU, 2 teclados, 5 mouse y 7 cables de alimentación), 37 por verificar (1 CPU, 4 teclados, 6 mouse, 2 cables de alimentación y 24 cables adicionales), ubicar las 23 computadoras en el mapa y verificar el estado de la silla F-42659. |
| **Pendientes de infraestructura** | VPS, dominio, HTTPS, SMTP institucional, administrador con correo institucional, dominios de correo definitivos, logotipo oficial de la UNAH. |

### 16.2 Prioridad alta

1. **Ubicar las 23 computadoras en el mapa** después de confirmar su posición en el aula (sin código: solo con el editor). Habilita el registro de uso.
2. **Completar y verificar los 54 códigos pendientes** leyendo las etiquetas físicas (sin código: **Inventario → Pendientes**).
3. **Registrar el administrador institucional** y retirar la cuenta de presentación.
4. **Desplegar en el VPS** cuando la universidad entregue las credenciales (capítulo 14).
5. **Programar respaldos periódicos** y una copia fuera de la computadora.

### 16.3 Prioridad media (propuestas, no implementadas)

- Importación del Excel desde la interfaz web (hoy es por línea de comandos).
- Pruebas automatizadas de extremo a extremo en el navegador (por ejemplo, con Playwright).
- Ejecutar la captura de hardware en las computadoras reales (solo se probó en el equipo de desarrollo).
- Limitación de solicitudes compartida si algún día hay más de una instancia (hoy es en memoria).
- Desactivar las reglas de firewall de Windows que permiten `node.exe` en redes públicas, dejando solo la regla del puerto 3000 en perfil Privado.
- Limpiar automáticamente los equipos `ESC-…` que el escenario 4 deja en la base de pruebas.

### 16.4 Prioridad baja y propuestas de expansión (ideas, no funcionalidades existentes)

- Inventario de otros laboratorios (el modelo ya admite varios `laboratorios`).
- Reservas de computadoras por horario de clase.
- Notificaciones por correo al resolver una incidencia.
- Panel de estadísticas por período académico.
- Impresión de etiquetas con QR por equipo.
- Modo oscuro.

---

## Capítulo 17. Protocolo de transferencia entre períodos académicos

Repita este procedimiento al final de **cada** período. Lo ejecuta el equipo saliente junto con el entrante y lo supervisa el docente o la jefatura.

| # | Paso | Cómo | Evidencia |
| --- | --- | --- | --- |
| 1 | Actualizar el repositorio | `git switch develop` y `git pull`; cerrar o documentar los PR abiertos | Lista de PR |
| 2 | Integrar los cambios aprobados | PR `develop → main` revisado, con CI en verde | PR fusionado |
| 3 | Crear una versión estable | `git tag -a vX.Y.Z -m "…"` en `main` y `git push origin vX.Y.Z` | Etiqueta en GitHub |
| 4 | Generar un respaldo | `respaldar-labcontrol.ps1 -Etiqueta fin-periodo` y copia fuera de la PC | `.dump` + `.sha256` |
| 5 | Actualizar la documentación | Este manual, `README.md`, `docs/` | Commit de documentación |
| 6 | Registrar lo implementado | `CHANGELOG.md` | Sección de la versión |
| 7 | Registrar los problemas conocidos | `docs/PENDIENTES.md` y GitHub Issues | Issues abiertos |
| 8 | Registrar las actividades pendientes | `ROADMAP.md` y capítulo 16 | Lista priorizada |
| 9 | Transferir los accesos | Invitar a los nuevos responsables en GitHub, registrar sus correos en **Administración** y **revocar** a quienes salen. Nunca compartir contraseñas ni archivos `.env` por chat | Lista de accesos |
| 10 | Entregar el proyecto | Carpeta de entrega (código de la etiqueta, respaldo, inventarios, manuales) | Acta o correo de entrega |
| 11 | Demostración funcional | Seguir `docs/DEFENSA.md` con los nuevos responsables | Asistencia |
| 12 | Verificar la instalación | Los nuevos responsables instalan **desde cero** en su computadora (capítulo 5) y ejecutan las pruebas | Captura de las pruebas en verde |

El período se considera transferido cuando el paso 12 está completo.

---

## Capítulo 18. Solución de problemas frecuentes

| Situación | Diagnóstico | Solución |
| --- | --- | --- |
| **Instalación:** `npm` «no se puede cargar… la ejecución de scripts está deshabilitada» | Política de ejecución de PowerShell | Use `npm.cmd` y `npx.cmd`. No hace falta cambiar la política. |
| **Instalación:** `npm ci` falla con `PrismaConfigEnvError: Cannot resolve environment variable: MIGRATION_DATABASE_URL` | No existe `.env`; `postinstall` ejecuta `prisma generate` | Cree `.env` primero: `powershell -File scripts\configurar-entorno.ps1` (o use `preparar-entorno.ps1`, que lo hace en orden). |
| **Instalación:** Docker no inicia | WSL 2 o la virtualización no están activos | `wsl --install`, active la virtualización en la BIOS y reinicie. |
| **Inicio:** «El puerto 3000 está ocupado por otro programa» | Otro proyecto (por ejemplo, otro servidor Node.js) usa el puerto | Cierre ese programa. El lanzador nunca detiene procesos ajenos. Para ver cuál es: `Get-NetTCPConnection -LocalPort 3000`. |
| **Inicio:** «Docker Desktop no está en ejecución» | Docker cerrado | Ábralo, espere a **Engine running** y repita. |
| **Inicio:** «El servidor no respondió» | Error al arrancar | Lea `.labcontrol\servidor-errores.log`. |
| **Base de datos:** `ECONNREFUSED 127.0.0.1:5433` | El contenedor `labcontrol-db` está detenido | `docker compose up -d db` o use el acceso directo. |
| **Base de datos:** la aplicación muestra 0 equipos después de restaurar | Se restauró con `--no-owner` | Restaure de nuevo con `restaurar-labcontrol.ps1` (no usa `--no-owner`). |
| **Base de datos:** `permission denied for table …` | Falta un permiso o una política en una migración nueva | Agregue `GRANT` y la política RLS (capítulo 8.6). |
| **Compilación:** `next build` falla con errores de tipos | Código con errores | `npm.cmd run typecheck` muestra el archivo y la línea exactos. |
| **Compilación:** cambios que no aparecen en el sistema | El servidor de producción usa la compilación anterior | Detenga y vuelva a iniciar: el lanzador recompila si el código cambió. |
| **Autenticación:** no llega el código | Local: el correo va a Mailpit | Abra `http://localhost:8025`. En el VPS revise las variables `MAIL_*`. |
| **Autenticación:** «correo no autorizado» o no recibe código | El correo no está autorizado o no es del dominio permitido | El administrador debe autorizarlo; la respuesta es neutra a propósito. |
| **Autenticación:** desde el teléfono vuelve siempre a `/acceso` | Cookies `Secure` sobre HTTP | Inicie con el lanzador (pone `COOKIE_SEGURA=false` en local). |
| **Importación:** «Errores» en la vista previa | Filas con datos inválidos en el Excel | Lea el informe en `datos-privados\informes\` y corrija el Excel, **sin inventar** códigos. |
| **Importación:** temor a duplicar | — | La importación es idempotente: repetirla no duplica. |
| **Git:** conflicto al actualizar la rama | Dos personas cambiaron las mismas líneas | Capítulo 11.5 (`git merge origin/develop`, editar y confirmar). |
| **Git:** «rejected (non-fast-forward)» al subir | La rama remota tiene commits nuevos | `git pull` y después `git push`. **Nunca** `--force`. |
| **Teléfonos:** el teléfono no abre la página | Otra red, red Pública o firewall | Misma Wi-Fi, red Privada, regla del puerto 3000 o punto de acceso móvil (10.9). |
| **Variables:** «Variable de entorno … no válida» al iniciar | Falta un valor o tiene un formato incorrecto | Compare su `.env` con `.env.example`. `src/lib/env.ts` valida cada variable. |
| **Respaldos:** «SHA-256 no coincide» al restaurar | El archivo está dañado o incompleto | Use otra copia del respaldo. |
| **Respaldos:** `pg_restore` muestra errores de propietario | Los roles no existen en un servidor nuevo | Cree los roles antes de restaurar (`docker/postgres/init/01-roles.sh` o DESPLIEGUE_VPS §3). |

---

## Capítulo 19. Glosario técnico

| Término | Definición sencilla |
| --- | --- |
| **App Router** | Forma de organizar Next.js: cada carpeta de `src/app` es una ruta. |
| **Auditoría** | Registro que no se puede borrar y que guarda quién hizo qué y cuándo. |
| **Base de pruebas** | Base de datos aparte (`labcontrol_pruebas`) con datos sintéticos, para probar sin tocar los datos reales. |
| **Branch (rama)** | Línea de trabajo paralela en Git. |
| **CHECK** | Regla de la base de datos que rechaza valores inválidos. |
| **CI (integración continua)** | Pruebas automáticas que GitHub ejecuta en cada PR. |
| **Commit** | Cambio guardado en el historial de Git, con autor y fecha. |
| **Contenedor (Docker)** | Programa empaquetado con todo lo que necesita (aquí, PostgreSQL y Mailpit). |
| **CSV** | Archivo de texto con columnas separadas por comas, que se abre en Excel. |
| **Dump** | Archivo de respaldo de la base de datos generado con `pg_dump`. |
| **HMAC** | Huella criptográfica con clave secreta. Se guarda en lugar del código de acceso. |
| **Idempotente** | Que repetirlo da el mismo resultado (no duplica). |
| **JWT** | Token firmado que demuestra que la sesión es válida. |
| **Merge** | Unir los cambios de una rama con otra. |
| **Migración** | Archivo SQL versionado que cambia la estructura de la base. |
| **Monolito modular** | Una sola aplicación organizada en módulos internos. |
| **ORM (Prisma)** | Herramienta que permite consultar la base con código tipado en lugar de SQL a mano. |
| **OTP** | Código de un solo uso enviado por correo para iniciar sesión. |
| **Pendiente de registrar** | Componente que existe físicamente pero cuyo código aún no se conoce. |
| **Pendiente de verificación** | Componente con un código dudoso que se debe comprobar en la etiqueta física. |
| **Posición física** | Lugar del plano del aula (01–20, P1–P4). Es distinto de la identidad del equipo. |
| **Pull Request (PR)** | Solicitud para integrar una rama, con revisión. |
| **RLS (Row Level Security)** | Reglas de PostgreSQL que deciden qué filas puede ver o cambiar cada usuario. |
| **Seed** | Script que carga los datos iniciales (aquí, solo la estructura del laboratorio). |
| **Server Action** | Función del servidor que un formulario invoca directamente. |
| **Server Component** | Componente de React que se ejecuta en el servidor. |
| **Sintético** | Dato inventado **solo** para pruebas o demostración. Nunca está en la base real. |
| **SMTP** | Protocolo para enviar correos. |
| **Trigger** | Función de la base que se ejecuta automáticamente al insertar o cambiar filas. |
| **VPS** | Servidor virtual en la nube o en el centro de datos de la universidad. |
| **Zod** | Biblioteca para validar datos en TypeScript. |

---

## Capítulo 20. Responsabilidad institucional

1. **Proteger la información del laboratorio.** El inventario institucional, los correos y los respaldos son información de la universidad. No se publican en GitHub, redes sociales ni carpetas compartidas sin autorización. El repositorio es público: revise cada commit.
2. **No inventar información de inventario.** Un código inventado puede provocar responsabilidades por bienes que no existen o pérdida de bienes que sí existen. Lo que no se sabe se marca como pendiente.
3. **Mantener la integridad de los datos.** No se borran registros históricos ni se editan directamente en la base: toda corrección se hace desde la interfaz y queda auditada. Las pruebas se hacen solo en la base de pruebas.
4. **Utilizar accesos autorizados.** Cada persona usa su propia cuenta. No se comparten códigos, sesiones ni archivos `.env`. Al terminar el período se revocan los accesos de quienes salen.
5. **Documentar las modificaciones.** Todo cambio va en un commit descriptivo, un PR revisado y el `CHANGELOG.md`. La documentación se actualiza en el mismo PR.
6. **Conservar la autoría.** No se reescribe el historial (`--force`, *squash* de ramas ajenas) ni se eliminan créditos. Quienes continúan el proyecto agregan su nombre; no reemplazan el de otros.
7. **Mantener la continuidad académica.** Cada período deja el sistema mejor de lo que lo recibió y aplica el protocolo del capítulo 17.
8. **No depender de cuentas personales a largo plazo.** Hoy el repositorio pertenece a la cuenta personal `Leon1891` y existe una cuenta temporal de administrador con correo personal. **Se recomienda que, cuando la universidad lo autorice, el repositorio se transfiera a una organización institucional de GitHub** (Settings → Transfer ownership, con aprobación del propietario actual). También se recomienda que el VPS, el dominio y el correo SMTP queden bajo cuentas institucionales del departamento, con al menos dos administradores designados por la jefatura.

---

*Fin del manual. Si encuentra una diferencia entre este manual y el sistema, abra un Issue en GitHub o corrija el manual en un PR: la documentación es parte del proyecto.*
