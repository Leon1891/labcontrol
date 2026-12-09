# Guía de instalación en Windows (para colaboradoras)

Esta guía parte de una computadora con Windows 10 u 11 **sin herramientas de desarrollo** y termina con LabControl en ejecución en `http://localhost:3000`, usando la rama asignada y una base de datos local **propia**.

> Use su **propia** cuenta de GitHub y su **propia** base de datos local. Nunca use la cuenta del propietario, nunca comparta tokens ni contraseñas y nunca se conecte a una base de datos de producción.

**Repositorio:** <https://github.com/Leon1891/labcontrol>
**Gestor de paquetes:** npm (el proyecto tiene `package-lock.json`; no use pnpm ni Yarn).

## 0. Requisitos de la computadora

| Requisito | Mínimo |
| --- | --- |
| Windows | 10 (22H2) u 11, 64 bits |
| RAM | 8 GB (Docker + Next.js) |
| Disco libre | 10 GB |
| Virtualización | Activada en BIOS/UEFI (necesaria para WSL 2 y Docker) |

## 1. Instalar las herramientas

Abra **PowerShell** (no hace falta que sea como administradora; los instaladores pedirán permiso cuando lo necesiten) y ejecute **uno por uno**:

```powershell
winget install --id Git.Git -e --source winget
```

```powershell
winget install --id OpenJS.NodeJS.LTS -e --source winget
```

```powershell
winget install --id Microsoft.VisualStudioCode -e --source winget
```

```powershell
winget install --id Docker.DockerDesktop -e --source winget
```

```powershell
winget install --id GitHub.cli -e --source winget
```

- **Node.js:** use la versión LTS (24.x o superior). El proyecto exige ≥ 20.9; el CI usa Node 24.
- **Docker Desktop:** al abrirlo por primera vez, acepte usar WSL 2. Si Windows pide instalar WSL, ejecute `wsl --install` y reinicie. Docker Desktop es gratuito para uso educativo y personal.
- **GitHub CLI** (`gh`) es opcional, pero facilita la autenticación y la creación de Pull Requests.
- Si `winget` no existe, descargue los instaladores desde las páginas oficiales: git-scm.com, nodejs.org, code.visualstudio.com, docker.com y cli.github.com.

**Cierre y vuelva a abrir PowerShell** para que se actualice el `PATH`. Compruebe:

```powershell
git --version; node -v; npm.cmd -v; docker --version
```

> **`npm` vs `npm.cmd`:** con la política de ejecución predeterminada, PowerShell bloquea `npm.ps1`. Use `npm.cmd` y `npx.cmd`. Opcionalmente, puede permitir scripts locales para su usuario con `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (es una decisión suya).

## 2. Configurar Git (una sola vez)

```powershell
git config --global user.name "Su Nombre"
```

```powershell
git config --global user.email "el-correo-de-su-cuenta-de-github@ejemplo.com"
```

```powershell
git config --global init.defaultBranch main
```

```powershell
git config --global pull.ff only
```

```powershell
git config --global core.autocrlf true
```

Para no exponer su correo personal en un repositorio público, puede usar el correo `@users.noreply.github.com` que GitHub muestra en *Settings → Emails*.

## 3. Autenticarse en GitHub

1. Acepte la invitación al repositorio: <https://github.com/Leon1891/labcontrol/invitations> (o desde el correo que le envió GitHub).
2. Inicie sesión desde la terminal con **su** cuenta:

```powershell
gh auth login --hostname github.com --git-protocol https --web
```

Siga las instrucciones del navegador. Si no instaló `gh`, Git abrirá el *Git Credential Manager* la primera vez que haga `push`.

## 4. Clonar el repositorio y cambiar a su rama

```powershell
cd $HOME\Documents
```

```powershell
git clone https://github.com/Leon1891/labcontrol.git
```

```powershell
cd labcontrol
```

**Colaboradora 1:**

```powershell
git switch feat/inventario-laboratorio
```

**Colaboradora 2:**

```powershell
git switch feat/accesos-control-uso
```

`git switch` crea la rama local y la vincula automáticamente con `origin/<rama>`. Compruébelo:

```powershell
git status -sb
```

Debe mostrar `## feat/...…origin/feat/...`.

## 5. Abrir en Visual Studio Code

```powershell
code .
```

VS Code ofrecerá instalar las **extensiones recomendadas** (`.vscode/extensions.json`): ESLint, Tailwind CSS IntelliSense, Prisma, Vitest, GitHub Pull Requests, GitLens, Docker y el corrector ortográfico en español. Acéptelas.

## 6. Preparar el proyecto (automático)

Abra **Docker Desktop** y espere a que indique *Engine running*. Luego, desde la carpeta del proyecto:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\preparar-entorno.ps1
```

El script:
1. comprueba Git, Node.js y Docker;
2. genera `.env` con secretos **aleatorios propios** (`scripts/configurar-entorno.ps1`);
3. instala las dependencias exactas (`npm ci`);
4. inicia PostgreSQL 17 (puerto 5433) y Mailpit (1025/8025) con Docker Compose, solo en `127.0.0.1`;
5. aplica las migraciones y carga los **datos sintéticos** (`DEMO-…`);
6. ejecuta `typecheck`, las pruebas unitarias y las pruebas RLS.

### Lo mismo, paso a paso (si prefiere hacerlo manualmente)

```powershell
npm.cmd run entorno
```

```powershell
npm.cmd ci
```

```powershell
npm.cmd run db:up
```

```powershell
npm.cmd run db:migrate
```

```powershell
npm.cmd run db:seed
```

## 7. Ejecutar el sistema

```powershell
npm.cmd run dev
```

- Aplicación: <http://localhost:3000>
- Buzón de pruebas (Mailpit): <http://localhost:8025>. Ahí llegan los códigos de acceso; **no se envía ningún correo a Internet**.
- Usuarios de demostración: `jefatura.demo@unah.edu.hn` (administrador) e `ingeniero.demo@unah.edu.hn` (ingeniero). Escriba el correo, abra Mailpit, copie el código de 6 dígitos y verifíquelo.
- **Desde el teléfono** (misma red Wi-Fi): `http://<IP-de-su-PC>:3000`. Obtenga la IP con `ipconfig`. Si no abre, el firewall de Windows está bloqueando el puerto 3000; permitirlo es decisión suya.

Para detener: `Ctrl + C` en la terminal y luego `npm.cmd run db:down` (los datos se conservan en el volumen `labcontrol_pgdata`).

## 8. Pruebas y compilación

| Comando | Qué verifica | Requiere |
| --- | --- | --- |
| `npm.cmd run typecheck` | Tipos TypeScript | — |
| `npm.cmd run lint` | ESLint | — |
| `npm.cmd test` | Pruebas unitarias (Vitest) | — |
| `npm.cmd run db:validate` | Esquema Prisma | — |
| `npm.cmd run test:rls` | Políticas Row Level Security | Base de datos |
| `npm.cmd run test:flujo` | Rutas HTTP y protecciones | Base de datos + `npm.cmd run dev` o `npm.cmd start` en otra terminal |
| `npm.cmd run build` | Compilación de producción | — |

El CI ejecuta todo lo anterior en cada Pull Request.

## 9. Base de datos

- Explorar los datos: `npm.cmd run db:studio` (Prisma Studio, en el navegador).
- Crear una migración: edite `prisma/schema.prisma` y ejecute `npx.cmd prisma migrate dev --name verbo_objeto`. Lea antes [CONTRATOS.md §3](CONTRATOS.md#3-base-de-datos-y-migraciones-estrategia-única).
- **Reiniciar la base de datos local desde cero** (borra **solo** sus datos locales de prueba):

```powershell
docker compose down -v
```

```powershell
npm.cmd run db:up; npm.cmd run db:migrate; npm.cmd run db:seed
```

## 10. Errores frecuentes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `npm : No se puede cargar el archivo ...npm.ps1` | Política de ejecución | Use `npm.cmd` |
| `error during connect` / `docker: command not found` | Docker Desktop cerrado o PATH sin actualizar | Abra Docker Desktop y espere a *Engine running*; reabra PowerShell |
| `WSL 2 installation is incomplete` | Falta WSL | `wsl --install`, reinicie |
| `Defina POSTGRES_SUPERUSER_PASSWORD en .env` | Falta `.env` | `npm.cmd run entorno` |
| `P1000: Authentication failed` | El `.env` cambió después de crear el volumen | `docker compose down -v` y repita la sección 9 |
| `port is already allocated` (5433, 8025, 3000) | Otro programa usa el puerto | Cierre el programa o detenga otro contenedor |
| `Cannot find module '@/generated/prisma/...'` | Cliente Prisma sin generar | `npx.cmd prisma generate` |
| `JWT_SECRET debe tener al menos 32 caracteres` | `.env` copiado a mano con `cambiar` | Borre `.env` y ejecute `npm.cmd run entorno` |
| El código OTP no llega | En desarrollo no se envía correo real | Ábralo en <http://localhost:8025> |
| `git push` rechazado: *protected branch* | Intentó publicar en `develop` o `main` | Trabaje en su rama y abra un PR ([GUIA_GIT.md](GUIA_GIT.md)) |
| `fatal: Not possible to fast-forward` | Su rama y la remota divergieron | `git fetch origin` y `git merge origin/<su-rama>`; ver GUIA_GIT §4 |
| Avisos `npm warn install-scripts` | npm 11 pide aprobar scripts de instalación de terceros | No afecta al proyecto: `prisma generate` se ejecuta en el `postinstall` del propio proyecto |
